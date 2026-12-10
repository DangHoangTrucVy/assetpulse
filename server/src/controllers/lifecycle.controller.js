import mongoose from 'mongoose';
import { AdjustmentRequest, DisposalRequest, LostReport } from '../models/assetLifecycleTickets.model.js';
import { Asset } from '../models/asset.model.js';
import {
  OPERATIONAL_STATUS,
  LOCK_STATE,
  LOCK_REFERENCE_TYPE,
  TICKET_STATUS,
} from '../constants/enums.js';
import { lockAsset, unlockAsset, writeAuditLog } from '../services/assetLock.service.js';
import { generateDocumentCode } from '../utils/codeGenerator.js';
import { AppError } from '../utils/appError.js';

// ================= 1. ĐIỀU CHỈNH NGUYÊN GIÁ / THÔNG SỐ (FLOW-ADJ) =================

export const getAdjustments = async (req, res, next) => {
  try {
    const items = await AdjustmentRequest.find()
      .populate('asset_id', 'asset_code name operational_status lock_state')
      .populate('created_by', 'employee_code full_name')
      .populate('approved_by', 'employee_code full_name')
      .sort({ created_at: -1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

export const createAdjustment = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { asset_id, adjustment_type, original_cost, salvage_value, useful_life_months, reason } = req.body;
    if (!asset_id || !adjustment_type || !original_cost || !useful_life_months || !reason) {
      return next(AppError.badRequest('Vui lòng điền đầy đủ thông tin điều chỉnh'));
    }
    if (Number(salvage_value) < 0 || Number(salvage_value) >= Number(original_cost)) {
      return next(AppError.badRequest('Giá trị thu hồi phải thỏa mãn 0 <= salvage_value < original_cost'));
    }

    const code = await generateDocumentCode(AdjustmentRequest, 'ADJ', 'adjustment_code');
    let created;

    await session.withTransaction(async () => {
      const asset = await Asset.findById(asset_id).session(session);
      if (!asset) throw AppError.notFound('Không tìm thấy tài sản');
      if (Number(original_cost) < asset.financials.accumulated_depreciation) {
        throw AppError.badRequest('Nguyên giá mới không được nhỏ hơn khấu hao đã lũy kế');
      }

      const [ticket] = await AdjustmentRequest.create(
        [
          {
            adjustment_code: code,
            asset_id: asset._id,
            created_by: req.user.id,
            adjustment_type,
            old_financials: {
              original_cost: asset.financials.original_cost,
              salvage_value: asset.financials.salvage_value,
              useful_life_months: asset.financials.useful_life_months,
              monthly_depreciation: asset.financials.monthly_depreciation,
              current_nbv: asset.financials.current_nbv,
            },
            new_financials: {
              original_cost: Number(original_cost),
              salvage_value: Number(salvage_value ?? 0),
              useful_life_months: Number(useful_life_months),
            },
            reason,
            status: TICKET_STATUS.PENDING_APPROVAL,
          },
        ],
        { session }
      );

      await lockAsset({
        assetId: asset._id,
        allowedStatuses: [OPERATIONAL_STATUS.AVAILABLE, OPERATIONAL_STATUS.IN_USE, OPERATIONAL_STATUS.UNDER_MAINTENANCE],
        targetLockState: LOCK_STATE.LOCKED_ADJUSTMENT,
        referenceType: LOCK_REFERENCE_TYPE.ADJUSTMENT,
        referenceId: ticket._id,
        referenceCode: ticket.adjustment_code,
        session,
      });

      created = ticket;
    });

    res.status(201).json({ success: true, message: 'Lập phiếu điều chỉnh giá trị thành công', data: created });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const approveAdjustment = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let updated;
    await session.withTransaction(async () => {
      const ticket = await AdjustmentRequest.findById(req.params.id).session(session);
      if (!ticket) throw AppError.notFound('Không tìm thấy phiếu điều chỉnh');
      if (ticket.status !== TICKET_STATUS.PENDING_APPROVAL) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu không ở trạng thái chờ duyệt');
      }

      const asset = await Asset.findById(ticket.asset_id).session(session);
      const { original_cost, salvage_value, useful_life_months } = ticket.new_financials;
      const newNbv = Number((original_cost - asset.financials.accumulated_depreciation).toFixed(2));
      const newMonthly = Number(((original_cost - salvage_value) / useful_life_months).toFixed(2));

      await unlockAsset({
        assetId: asset._id,
        expectedReferenceId: ticket._id,
        updates: {
          'financials.original_cost': original_cost,
          'financials.salvage_value': salvage_value,
          'financials.useful_life_months': useful_life_months,
          'financials.monthly_depreciation': newMonthly,
          'financials.current_nbv': newNbv,
        },
        session,
      });

      ticket.status = TICKET_STATUS.COMPLETED;
      ticket.approved_by = req.user.id;
      ticket.approved_at = new Date();
      await ticket.save({ session });

      await writeAuditLog({
        assetId: asset._id,
        actorId: req.user.id,
        action: 'ASSET_ADJUSTED',
        referenceType: LOCK_REFERENCE_TYPE.ADJUSTMENT,
        referenceId: ticket._id,
        oldValue: ticket.old_financials,
        newValue: { original_cost, salvage_value, useful_life_months, monthly_depreciation: newMonthly, current_nbv: newNbv },
        reason: ticket.reason,
        session,
      });

      updated = ticket;
    });

    res.json({ success: true, message: 'Phê duyệt điều chỉnh giá trị thành công', data: updated });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const rejectAdjustment = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { reject_reason } = req.body;
    if (!reject_reason || !reject_reason.trim()) return next(AppError.badRequest('Bắt buộc nhập lý do từ chối'));

    let updated;
    await session.withTransaction(async () => {
      const ticket = await AdjustmentRequest.findById(req.params.id).session(session);
      if (!ticket || ticket.status !== TICKET_STATUS.PENDING_APPROVAL) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Không thể từ chối phiếu điều chỉnh này');
      }

      await unlockAsset({ assetId: ticket.asset_id, expectedReferenceId: ticket._id, session });
      ticket.status = TICKET_STATUS.REJECTED;
      ticket.reject_reason = reject_reason.trim();
      ticket.approved_by = req.user.id;
      ticket.approved_at = new Date();
      await ticket.save({ session });
      updated = ticket;
    });

    res.json({ success: true, message: 'Đã từ chối phiếu điều chỉnh', data: updated });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

// ================= 2. THANH LÝ TÀI SẢN (FLOW-DSP) =================

export const getDisposals = async (req, res, next) => {
  try {
    const items = await DisposalRequest.find()
      .populate('asset_id', 'asset_code name operational_status lock_state financials')
      .populate('created_by', 'employee_code full_name')
      .populate('approved_by', 'employee_code full_name')
      .sort({ created_at: -1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

export const createDisposal = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { asset_id, disposal_reason, disposal_proceeds = 0, disposal_date, notes = '' } = req.body;
    if (!asset_id || !disposal_reason || !disposal_date) {
      return next(AppError.badRequest('Vui lòng nhập đầy đủ thông tin phiếu thanh lý'));
    }

    const code = await generateDocumentCode(DisposalRequest, 'DSP', 'disposal_code');
    let created;

    await session.withTransaction(async () => {
      const asset = await Asset.findById(asset_id).session(session);
      if (!asset) throw AppError.notFound('Không tìm thấy tài sản');

      const [ticket] = await DisposalRequest.create(
        [
          {
            disposal_code: code,
            asset_id: asset._id,
            created_by: req.user.id,
            disposal_reason,
            disposal_proceeds: Number(disposal_proceeds),
            nbv_at_disposal: asset.financials.current_nbv,
            disposal_date,
            notes,
            status: TICKET_STATUS.PENDING_APPROVAL,
          },
        ],
        { session }
      );

      await lockAsset({
        assetId: asset._id,
        allowedStatuses: [OPERATIONAL_STATUS.AVAILABLE, OPERATIONAL_STATUS.IN_USE, OPERATIONAL_STATUS.UNDER_MAINTENANCE],
        targetLockState: LOCK_STATE.LOCKED_DISPOSAL,
        referenceType: LOCK_REFERENCE_TYPE.DISPOSAL,
        referenceId: ticket._id,
        referenceCode: ticket.disposal_code,
        session,
      });

      created = ticket;
    });

    res.status(201).json({ success: true, message: 'Lập phiếu thanh lý thành công', data: created });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const approveDisposal = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let updated;
    await session.withTransaction(async () => {
      const ticket = await DisposalRequest.findById(req.params.id).session(session);
      if (!ticket || ticket.status !== TICKET_STATUS.PENDING_APPROVAL) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu thanh lý không ở trạng thái chờ duyệt');
      }

      const oldAsset = await Asset.findById(ticket.asset_id).session(session).lean();

      await unlockAsset({
        assetId: ticket.asset_id,
        expectedReferenceId: ticket._id,
        updates: {
          operational_status: OPERATIONAL_STATUS.DISPOSED,
          assignee_id: null,
        },
        session,
      });

      ticket.status = TICKET_STATUS.COMPLETED;
      ticket.approved_by = req.user.id;
      ticket.approved_at = new Date();
      await ticket.save({ session });

      await writeAuditLog({
        assetId: ticket.asset_id,
        actorId: req.user.id,
        action: 'ASSET_DISPOSED',
        referenceType: LOCK_REFERENCE_TYPE.DISPOSAL,
        referenceId: ticket._id,
        oldValue: { operational_status: oldAsset.operational_status, assignee_id: oldAsset.assignee_id },
        newValue: { operational_status: OPERATIONAL_STATUS.DISPOSED, disposal_proceeds: ticket.disposal_proceeds },
        reason: `${ticket.disposal_reason}: ${ticket.notes}`,
        session,
      });

      updated = ticket;
    });

    res.json({ success: true, message: 'Đã duyệt thanh lý và khóa vĩnh viễn vòng đời tài sản', data: updated });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const rejectDisposal = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { reject_reason } = req.body;
    if (!reject_reason || !reject_reason.trim()) return next(AppError.badRequest('Bắt buộc nhập lý do từ chối'));

    let updated;
    await session.withTransaction(async () => {
      const ticket = await DisposalRequest.findById(req.params.id).session(session);
      if (!ticket || ticket.status !== TICKET_STATUS.PENDING_APPROVAL) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Không thể từ chối phiếu thanh lý này');
      }

      await unlockAsset({ assetId: ticket.asset_id, expectedReferenceId: ticket._id, session });
      ticket.status = TICKET_STATUS.REJECTED;
      ticket.reject_reason = reject_reason.trim();
      ticket.approved_by = req.user.id;
      ticket.approved_at = new Date();
      await ticket.save({ session });
      updated = ticket;
    });

    res.json({ success: true, message: 'Đã từ chối phiếu thanh lý', data: updated });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

// ================= 3. BÁO MẤT TÀI SẢN (FLOW-LST) =================

export const getLostReports = async (req, res, next) => {
  try {
    const items = await LostReport.find()
      .populate('asset_id', 'asset_code name operational_status lock_state financials')
      .populate('reported_by', 'employee_code full_name')
      .populate('resolved_by', 'employee_code full_name')
      .sort({ created_at: -1 })
      .lean();
    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

export const createLostReport = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { asset_id, incident_date, incident_location, description } = req.body;
    if (!asset_id || !incident_date || !incident_location || !description) {
      return next(AppError.badRequest('Vui lòng điền đầy đủ thông tin biên bản báo mất'));
    }

    const code = await generateDocumentCode(LostReport, 'LST', 'lost_code');
    let created;

    await session.withTransaction(async () => {
      const [report] = await LostReport.create(
        [
          {
            lost_code: code,
            asset_id,
            reported_by: req.user.id,
            incident_date,
            incident_location,
            description,
            status: TICKET_STATUS.INVESTIGATING,
          },
        ],
        { session }
      );

      await lockAsset({
        assetId: asset_id,
        allowedStatuses: [OPERATIONAL_STATUS.AVAILABLE, OPERATIONAL_STATUS.IN_USE, OPERATIONAL_STATUS.UNDER_MAINTENANCE],
        targetLockState: LOCK_STATE.LOCKED_DISPOSAL,
        referenceType: LOCK_REFERENCE_TYPE.LOST_REPORT,
        referenceId: report._id,
        referenceCode: report.lost_code,
        session,
      });

      created = report;
    });

    res.status(201).json({ success: true, message: 'Lập biên bản báo mất thành công', data: created });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const resolveLostReport = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { resolution_status, restored_status = OPERATIONAL_STATUS.IN_USE, compensation_note = '' } = req.body;
    if (![TICKET_STATUS.FOUND_RESOLVED, TICKET_STATUS.CONFIRMED_LOST].includes(resolution_status)) {
      return next(AppError.badRequest('Kết quả đối soát phải là FOUND_RESOLVED hoặc CONFIRMED_LOST'));
    }

    let updated;
    await session.withTransaction(async () => {
      const report = await LostReport.findById(req.params.id).session(session);
      if (!report || report.status !== TICKET_STATUS.INVESTIGATING) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Biên bản báo mất không ở trạng thái điều tra');
      }

      const oldAsset = await Asset.findById(report.asset_id).session(session).lean();

      if (resolution_status === TICKET_STATUS.FOUND_RESOLVED) {
        const nextUpdates = { operational_status: restored_status };
        if (restored_status === OPERATIONAL_STATUS.AVAILABLE) nextUpdates.assignee_id = null;

        await unlockAsset({
          assetId: report.asset_id,
          expectedReferenceId: report._id,
          updates: nextUpdates,
          session,
        });

        await writeAuditLog({
          assetId: report.asset_id,
          actorId: req.user.id,
          action: 'ASSET_FOUND',
          referenceType: LOCK_REFERENCE_TYPE.LOST_REPORT,
          referenceId: report._id,
          newValue: nextUpdates,
          reason: compensation_note || 'Đã tìm thấy tài sản',
          session,
        });
      } else {
        await unlockAsset({
          assetId: report.asset_id,
          expectedReferenceId: report._id,
          updates: { operational_status: OPERATIONAL_STATUS.DISPOSED, assignee_id: null },
          session,
        });

        await writeAuditLog({
          assetId: report.asset_id,
          actorId: req.user.id,
          action: 'ASSET_LOST_CONFIRMED',
          referenceType: LOCK_REFERENCE_TYPE.LOST_REPORT,
          referenceId: report._id,
          oldValue: { operational_status: oldAsset.operational_status, current_nbv: oldAsset.financials.current_nbv },
          newValue: { operational_status: OPERATIONAL_STATUS.DISPOSED, reason: 'LOST_VERIFIED' },
          reason: compensation_note || 'Xác nhận mất tài sản và chốt thanh lý',
          session,
        });
      }

      report.status = resolution_status;
      report.compensation_note = compensation_note;
      report.resolved_by = req.user.id;
      report.resolved_at = new Date();
      await report.save({ session });
      updated = report;
    });

    res.json({ success: true, message: 'Chốt đối soát hồ sơ mất tài sản thành công', data: updated });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};