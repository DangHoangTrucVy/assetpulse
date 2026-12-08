import mongoose from 'mongoose';
import { AllocationRequest } from '../models/allocationRequest.model.js';
import { Asset } from '../models/asset.model.js';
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

export const getAllocations = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;

    if (req.user.role === USER_ROLES.EMPLOYEE) {
      filter.$or = [{ requested_by: req.user.id }, { assignee_id: req.user.id }];
    } else if (req.user.role === USER_ROLES.DEPT_MANAGER) {
      filter.target_department_id = req.user.department_id;
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      AllocationRequest.find(filter)
        .populate('category_id', 'code name')
        .populate('asset_id', 'asset_code name serial_number operational_status lock_state')
        .populate('requested_by', 'employee_code full_name')
        .populate('assignee_id', 'employee_code full_name')
        .populate('target_department_id', 'code name')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      AllocationRequest.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items,
      meta: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    });
  } catch (error) {
    next(error);
  }
};

export const createAllocation = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { category_id, asset_id, assignee_id, target_department_id, expected_handover_date, reason } = req.body;
    if (!category_id || !reason) {
      return next(AppError.badRequest('Vui lòng chọn loại tài sản và nhập lý do cấp phát'));
    }

    const isEmployee = req.user.role === USER_ROLES.EMPLOYEE;
    const finalAssigneeId = isEmployee ? req.user.id : assignee_id;
    const finalDeptId = isEmployee ? req.user.department_id : target_department_id;

    if (!finalAssigneeId || !finalDeptId) {
      return next(AppError.badRequest('Thiếu thông tin người nhận hoặc phòng ban tiếp nhận'));
    }

    // Nhánh A: EMPLOYEE gửi yêu cầu theo loại (không khóa asset_id cụ thể)
    // Nhánh B: ASSET_MANAGER lập trực tiếp (chọn đích danh asset_id và khóa ngay)
    const chosenAssetId = !isEmployee && asset_id ? asset_id : null;
    const requestCode = await generateDocumentCode(AllocationRequest, 'ALC', 'request_code');

    let createdTicket;
    await session.withTransaction(async () => {
      const [ticket] = await AllocationRequest.create(
        [
          {
            request_code: requestCode,
            category_id,
            asset_id: chosenAssetId,
            requested_by: req.user.id,
            assignee_id: finalAssigneeId,
            target_department_id: finalDeptId,
            expected_handover_date: expected_handover_date || null,
            reason,
            status: TICKET_STATUS.PENDING_APPROVAL,
          },
        ],
        { session }
      );

      if (chosenAssetId) {
        await lockAsset({
          assetId: chosenAssetId,
          allowedStatuses: [OPERATIONAL_STATUS.AVAILABLE],
          targetLockState: LOCK_STATE.LOCKED_ALLOCATION,
          referenceType: LOCK_REFERENCE_TYPE.ALLOCATION,
          referenceId: ticket._id,
          referenceCode: ticket.request_code,
          session,
        });
      }

      createdTicket = ticket;
    });

    res.status(201).json({
      success: true,
      message: 'Tạo phiếu cấp phát thành công',
      data: createdTicket,
    });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const approveAllocation = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { asset_id } = req.body;
    let updatedTicket;

    await session.withTransaction(async () => {
      const ticket = await AllocationRequest.findById(req.params.id).session(session);
      if (!ticket) throw AppError.notFound('Không tìm thấy phiếu cấp phát');
      if (ticket.status !== TICKET_STATUS.PENDING_APPROVAL) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Chỉ có thể duyệt phiếu đang ở trạng thái PENDING_APPROVAL');
      }

      if (
        req.user.role === USER_ROLES.DEPT_MANAGER &&
        ticket.target_department_id.toString() !== req.user.department_id
      ) {
        throw AppError.forbidden('Bạn chỉ có thể duyệt yêu cầu cấp phát thuộc phòng ban mình');
      }

      // Nếu phiếu chưa gán mã tài sản cụ thể (nhánh Employee xin theo loại)
      if (!ticket.asset_id) {
        if (!asset_id) {
          throw AppError.badRequest('Vui lòng gán mã tài sản cụ thể trước khi phê duyệt');
        }
        const asset = await Asset.findById(asset_id).session(session);
        if (!asset || asset.category_id.toString() !== ticket.category_id.toString()) {
          throw AppError.badRequest('Tài sản được gán không thuộc đúng danh mục yêu cầu');
        }

        await lockAsset({
          assetId: asset._id,
          allowedStatuses: [OPERATIONAL_STATUS.AVAILABLE],
          targetLockState: LOCK_STATE.LOCKED_ALLOCATION,
          referenceType: LOCK_REFERENCE_TYPE.ALLOCATION,
          referenceId: ticket._id,
          referenceCode: ticket.request_code,
          session,
        });

        ticket.asset_id = asset._id;
      }

      ticket.status = TICKET_STATUS.WAITING_HANDOVER;
      ticket.approved_by = req.user.id;
      ticket.approved_at = new Date();
      await ticket.save({ session });
      updatedTicket = ticket;
    });

    res.json({ success: true, message: 'Phê duyệt phiếu cấp phát thành công', data: updatedTicket });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const rejectAllocation = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { reject_reason } = req.body;
    if (!reject_reason || !reject_reason.trim()) {
      return next(AppError.badRequest('Bắt buộc nhập lý do từ chối'));
    }

    let updatedTicket;
    await session.withTransaction(async () => {
      const ticket = await AllocationRequest.findById(req.params.id).session(session);
      if (!ticket) throw AppError.notFound('Không tìm thấy phiếu cấp phát');
      if (![TICKET_STATUS.PENDING_APPROVAL, TICKET_STATUS.WAITING_HANDOVER].includes(ticket.status)) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Không thể từ chối phiếu ở trạng thái hiện tại');
      }

      if (ticket.asset_id) {
        await unlockAsset({
          assetId: ticket.asset_id,
          expectedReferenceId: ticket._id,
          session,
        });
      }

      ticket.status = TICKET_STATUS.REJECTED;
      ticket.reject_reason = reject_reason.trim();
      ticket.approved_by = req.user.id;
      ticket.approved_at = new Date();
      await ticket.save({ session });
      updatedTicket = ticket;
    });

    res.json({ success: true, message: 'Đã từ chối phiếu cấp phát và giải phóng tài sản', data: updatedTicket });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const handoverAllocation = async (req, res, next) => {
  try {
    const ticket = await AllocationRequest.findById(req.params.id);
    if (!ticket) return next(AppError.notFound('Không tìm thấy phiếu cấp phát'));
    if (ticket.status !== TICKET_STATUS.WAITING_HANDOVER) {
      return next(AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu chưa được duyệt xuất giao'));
    }

    ticket.status = TICKET_STATUS.PENDING_RECEIPT;
    await ticket.save();

    res.json({ success: true, message: 'Đã xuất bàn giao, chờ nhân viên xác nhận nhận', data: ticket });
  } catch (error) {
    next(error);
  }
};

export const confirmAllocationReceipt = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { handover_condition } = req.body;
    if (!handover_condition || !handover_condition.trim()) {
      return next(AppError.badRequest('Vui lòng ghi nhận tình trạng ngoại quan tài sản lúc nhận'));
    }

    let updatedTicket;
    await session.withTransaction(async () => {
      const ticket = await AllocationRequest.findById(req.params.id).session(session);
      if (!ticket) throw AppError.notFound('Không tìm thấy phiếu cấp phát');
      if (ticket.status !== TICKET_STATUS.PENDING_RECEIPT) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu chưa ở trạng thái chờ xác nhận nhận (PENDING_RECEIPT)');
      }
      if (ticket.assignee_id.toString() !== req.user.id) {
        throw AppError.forbidden('Chỉ người được chỉ định nhận tài sản mới có quyền xác nhận bàn giao');
      }

      const oldAsset = await Asset.findById(ticket.asset_id).session(session).lean();

      await unlockAsset({
        assetId: ticket.asset_id,
        expectedReferenceId: ticket._id,
        updates: {
          assignee_id: ticket.assignee_id,
          department_id: ticket.target_department_id,
          operational_status: OPERATIONAL_STATUS.IN_USE,
        },
        session,
      });

      ticket.status = TICKET_STATUS.COMPLETED;
      ticket.handover_condition = handover_condition.trim();
      ticket.received_at = new Date();
      await ticket.save({ session });

      await writeAuditLog({
        assetId: ticket.asset_id,
        actorId: req.user.id,
        action: 'ASSET_ALLOCATED',
        referenceType: LOCK_REFERENCE_TYPE.ALLOCATION,
        referenceId: ticket._id,
        oldValue: {
          operational_status: oldAsset.operational_status,
          department_id: oldAsset.department_id,
          assignee_id: oldAsset.assignee_id,
        },
        newValue: {
          operational_status: OPERATIONAL_STATUS.IN_USE,
          department_id: ticket.target_department_id,
          assignee_id: ticket.assignee_id,
        },
        reason: ticket.reason,
        session,
      });

      updatedTicket = ticket;
    });

    res.json({ success: true, message: 'Xác nhận nhận tài sản thành công', data: updatedTicket });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};