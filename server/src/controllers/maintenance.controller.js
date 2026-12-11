import mongoose from 'mongoose';
import { ReturnRequest, MaintenanceRecord } from '../models/maintenance.model.js';
import { Asset } from '../models/asset.model.js';
import { User } from '../models/user.model.js';
import {
  OPERATIONAL_STATUS,
  LOCK_STATE,
  LOCK_REFERENCE_TYPE,
  TICKET_STATUS,
  USER_ROLES,
} from '../constants/enums.js';
import { lockAsset, unlockAsset, writeAuditLog } from '../services/assetLock.service.js';
import { generateDocumentCode } from '../utils/codeGenerator.js';
import { AppError } from '../utils/appError.js';

// ================= 4A. THU HỒI TÀI SẢN =================

export const getReturns = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status) filter.status = status;

    if (req.user.role === USER_ROLES.EMPLOYEE) {
      filter.returned_by = req.user.id;
    } else if (req.user.role === USER_ROLES.DEPT_MANAGER) {
      const deptAssets = await Asset.find({ department_id: req.user.department_id }).distinct('_id');
      filter.asset_id = { $in: deptAssets };
    }

    const items = await ReturnRequest.find(filter)
      .populate('asset_id', 'asset_code name serial_number operational_status lock_state department_id')
      .populate('returned_by', 'employee_code full_name')
      .populate('processed_by', 'employee_code full_name')
      .sort({ created_at: -1 })
      .lean();

    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

export const createReturn = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { asset_id, reason } = req.body;
    if (!asset_id || !reason) {
      return next(AppError.badRequest('Vui lòng chọn tài sản và nhập lý do thu hồi/trả'));
    }

    const returnCode = await generateDocumentCode(ReturnRequest, 'RET', 'return_code');
    let createdReturn;

    await session.withTransaction(async () => {
      const asset = await Asset.findById(asset_id).session(session);
      if (!asset) throw AppError.notFound('Không tìm thấy tài sản');

      if (
        req.user.role === USER_ROLES.EMPLOYEE &&
        asset.assignee_id?.toString() !== req.user.id
      ) {
        throw AppError.forbidden('Bạn chỉ có thể lập phiếu trả cho tài sản đang đứng tên mình');
      }

      const [ticket] = await ReturnRequest.create(
        [
          {
            return_code: returnCode,
            asset_id: asset._id,
            returned_by: req.user.id,
            reason,
            status: TICKET_STATUS.IN_PROGRESS,
          },
        ],
        { session }
      );

      await lockAsset({
        assetId: asset._id,
        allowedStatuses: [OPERATIONAL_STATUS.IN_USE],
        targetLockState: LOCK_STATE.LOCKED_TRANSFER,
        referenceType: LOCK_REFERENCE_TYPE.RETURN,
        referenceId: ticket._id,
        referenceCode: ticket.return_code,
        session,
      });

      createdReturn = ticket;
    });

    res.status(201).json({ success: true, message: 'Tạo phiếu thu hồi tài sản thành công', data: createdReturn });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const inspectReturn = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { inspection_outcome, inspection_note = '' } = req.body;
    if (!['GOOD_TO_STOCK', 'NEED_REPAIR', 'BEYOND_REPAIR'].includes(inspection_outcome)) {
      return next(AppError.badRequest('Kết quả nghiệm thu phải là GOOD_TO_STOCK, NEED_REPAIR hoặc BEYOND_REPAIR'));
    }

    let resultData;
    await session.withTransaction(async () => {
      const ticket = await ReturnRequest.findById(req.params.id).session(session);
      if (!ticket) throw AppError.notFound('Không tìm thấy phiếu thu hồi');
      if (ticket.status !== TICKET_STATUS.IN_PROGRESS) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu thu hồi này đã được xử lý');
      }

      const oldAsset = await Asset.findById(ticket.asset_id).session(session).lean();
      let nextOperationalStatus = OPERATIONAL_STATUS.AVAILABLE;
      if (inspection_outcome === 'NEED_REPAIR') {
        nextOperationalStatus = OPERATIONAL_STATUS.UNDER_MAINTENANCE;
      }

      await unlockAsset({
        assetId: ticket.asset_id,
        expectedReferenceId: ticket._id,
        updates: {
          assignee_id: null,
          operational_status: nextOperationalStatus,
        },
        session,
      });

      // Nếu cần sửa chữa, tự động mở phiếu bảo trì IN_PROGRESS
      let autoMaintenance = null;
      if (inspection_outcome === 'NEED_REPAIR') {
        const mntCode = await generateDocumentCode(MaintenanceRecord, 'MNT', 'maintenance_code');
        const [mnt] = await MaintenanceRecord.create(
          [
            {
              maintenance_code: mntCode,
              asset_id: ticket.asset_id,
              created_by: req.user.id,
              type: 'CORRECTIVE',
              issue_description: inspection_note || `Hư hỏng phát hiện khi thu hồi (${ticket.return_code})`,
              status: TICKET_STATUS.IN_PROGRESS,
              accepted_by: req.user.id,
              started_at: new Date(),
            },
          ],
          { session }
        );
        autoMaintenance = mnt;
      }

      ticket.inspection_outcome = inspection_outcome;
      ticket.inspection_note = inspection_note;
      ticket.processed_by = req.user.id;
      ticket.status = TICKET_STATUS.COMPLETED;
      ticket.completed_at = new Date();
      await ticket.save({ session });

      await writeAuditLog({
        assetId: ticket.asset_id,
        actorId: req.user.id,
        action: 'ASSET_RETURNED',
        referenceType: LOCK_REFERENCE_TYPE.RETURN,
        referenceId: ticket._id,
        oldValue: { operational_status: oldAsset.operational_status, assignee_id: oldAsset.assignee_id },
        newValue: { operational_status: nextOperationalStatus, assignee_id: null, outcome: inspection_outcome },
        reason: inspection_note || ticket.reason,
        session,
      });

      resultData = { return_ticket: ticket, auto_maintenance: autoMaintenance };
    });

    res.json({ success: true, message: 'Nghiệm thu thu hồi tài sản thành công', data: resultData });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

// ================= 4B. BÁO HỎNG & BẢO TRÌ =================

export const getMaintenances = async (req, res, next) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status) filter.status = status;

    if (req.user.role === USER_ROLES.EMPLOYEE) {
      const myAssets = await Asset.find({ assignee_id: req.user.id }).distinct('_id');
      filter.$or = [{ created_by: req.user.id }, { asset_id: { $in: myAssets } }];
    } else if (req.user.role === USER_ROLES.DEPT_MANAGER) {
      const deptAssets = await Asset.find({ department_id: req.user.department_id }).distinct('_id');
      filter.asset_id = { $in: deptAssets };
    }

    const items = await MaintenanceRecord.find(filter)
      .populate('asset_id', 'asset_code name serial_number operational_status lock_state assignee_id department_id')
      .populate('created_by', 'employee_code full_name')
      .populate('accepted_by', 'employee_code full_name')
      .sort({ created_at: -1 })
      .lean();

    res.json({ success: true, data: items });
  } catch (error) {
    next(error);
  }
};

export const reportIncident = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { asset_id, issue_description } = req.body;
    if (!asset_id || !issue_description) {
      return next(AppError.badRequest('Vui lòng chọn tài sản và mô tả sự cố hư hỏng'));
    }

    const mntCode = await generateDocumentCode(MaintenanceRecord, 'MNT', 'maintenance_code');
    let createdReport;

    await session.withTransaction(async () => {
      const [record] = await MaintenanceRecord.create(
        [
          {
            maintenance_code: mntCode,
            asset_id,
            created_by: req.user.id,
            type: 'CORRECTIVE',
            issue_description,
            status: TICKET_STATUS.REPORTED,
          },
        ],
        { session }
      );

      // Giữ nguyên operational_status, đặt LOCKED_TRANSFER để chặn điều chuyển nhầm máy đang báo hỏng
      await lockAsset({
        assetId: asset_id,
        allowedStatuses: [OPERATIONAL_STATUS.IN_USE, OPERATIONAL_STATUS.AVAILABLE],
        targetLockState: LOCK_STATE.LOCKED_TRANSFER,
        referenceType: LOCK_REFERENCE_TYPE.MAINTENANCE,
        referenceId: record._id,
        referenceCode: record.maintenance_code,
        session,
      });

      createdReport = record;
    });

    res.status(201).json({ success: true, message: 'Gửi phiếu báo hỏng thành công', data: createdReport });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const acceptMaintenance = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { vendor_or_technician = '', estimated_cost = 0 } = req.body;
    let updatedRecord;

    await session.withTransaction(async () => {
      const record = await MaintenanceRecord.findById(req.params.id).session(session);
      if (!record) throw AppError.notFound('Không tìm thấy phiếu bảo trì');
      if (record.status !== TICKET_STATUS.REPORTED) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu không ở trạng thái REPORTED');
      }

      // Chuyển sang UNDER_MAINTENANCE và giải phóng lock_state = UNLOCKED (vì UNDER_MAINTENANCE đã tự chặn luồng khác)
      await unlockAsset({
        assetId: record.asset_id,
        expectedReferenceId: record._id,
        updates: { operational_status: OPERATIONAL_STATUS.UNDER_MAINTENANCE },
        session,
      });

      record.status = TICKET_STATUS.IN_PROGRESS;
      record.vendor_or_technician = vendor_or_technician;
      record.estimated_cost = estimated_cost;
      record.accepted_by = req.user.id;
      record.started_at = new Date();
      await record.save({ session });

      await writeAuditLog({
        assetId: record.asset_id,
        actorId: req.user.id,
        action: 'MAINTENANCE_STARTED',
        referenceType: LOCK_REFERENCE_TYPE.MAINTENANCE,
        referenceId: record._id,
        newValue: { operational_status: OPERATIONAL_STATUS.UNDER_MAINTENANCE },
        reason: record.issue_description,
        session,
      });

      updatedRecord = record;
    });

    res.json({ success: true, message: 'Đã tiếp nhận sửa chữa tài sản', data: updatedRecord });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const completeMaintenance = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { actual_cost = 0, repair_result, post_status } = req.body;
    if (![OPERATIONAL_STATUS.IN_USE, OPERATIONAL_STATUS.AVAILABLE].includes(post_status)) {
      return next(AppError.badRequest('Trạng thái sau sửa chữa phải là IN_USE hoặc AVAILABLE'));
    }

    let updatedRecord;
    await session.withTransaction(async () => {
      const record = await MaintenanceRecord.findById(req.params.id).session(session);
      if (!record) throw AppError.notFound('Không tìm thấy phiếu bảo trì');
      if (record.status !== TICKET_STATUS.IN_PROGRESS) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu bảo trì chưa ở trạng thái IN_PROGRESS');
      }

      const asset = await Asset.findById(record.asset_id).session(session);
      let nextAssigneeId = asset.assignee_id;

      if (post_status === OPERATIONAL_STATUS.AVAILABLE) {
        nextAssigneeId = null;
      } else if (post_status === OPERATIONAL_STATUS.IN_USE) {
        if (!asset.assignee_id) {
          throw AppError.badRequest('Tài sản chưa có người giữ cũ, không thể chọn trạng thái IN_USE');
        }
        const holder = await User.findById(asset.assignee_id).session(session);
        if (!holder || !holder.is_active || holder.department_id?.toString() !== asset.department_id.toString()) {
          throw AppError.conflict(
            'INVALID_STATE_TRANSITION',
            'Người giữ cũ đã nghỉ việc hoặc chuyển phòng ban, bắt buộc đưa tài sản về AVAILABLE'
          );
        }
      }

      asset.operational_status = post_status;
      asset.assignee_id = nextAssigneeId;
      await asset.save({ session });

      record.actual_cost = actual_cost;
      record.repair_result = repair_result || '';
      record.post_status = post_status;
      record.status = TICKET_STATUS.COMPLETED;
      record.completed_at = new Date();
      await record.save({ session });

      await writeAuditLog({
        assetId: asset._id,
        actorId: req.user.id,
        action: 'MAINTENANCE_COMPLETED',
        referenceType: LOCK_REFERENCE_TYPE.MAINTENANCE,
        referenceId: record._id,
        oldValue: { operational_status: OPERATIONAL_STATUS.UNDER_MAINTENANCE },
        newValue: { operational_status: post_status, assignee_id: nextAssigneeId, actual_cost },
        reason: repair_result || 'Hoàn tất bảo trì sửa chữa',
        session,
      });

      updatedRecord = record;
    });

    res.json({ success: true, message: 'Hoàn tất bảo trì tài sản', data: updatedRecord });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};