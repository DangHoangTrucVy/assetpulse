import mongoose from 'mongoose';
import { TransferRequest } from '../models/transferRequest.model.js';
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

export const getTransfers = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = {};
    if (status) filter.status = status;

    if (req.user.role === USER_ROLES.DEPT_MANAGER) {
      filter.$or = [
        { from_department_id: req.user.department_id },
        { to_department_id: req.user.department_id },
      ];
    } else if (req.user.role === USER_ROLES.EMPLOYEE) {
      filter.$or = [{ from_assignee_id: req.user.id }, { to_assignee_id: req.user.id }];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      TransferRequest.find(filter)
        .populate('asset_id', 'asset_code name serial_number operational_status lock_state')
        .populate('from_department_id', 'code name')
        .populate('from_assignee_id', 'employee_code full_name')
        .populate('to_department_id', 'code name')
        .populate('to_assignee_id', 'employee_code full_name')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      TransferRequest.countDocuments(filter),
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

export const createTransfer = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { asset_id, to_department_id, to_assignee_id = null, effective_date, reason } = req.body;
    if (!asset_id || !to_department_id || !effective_date || !reason) {
      return next(AppError.badRequest('Vui lòng nhập đầy đủ thông tin phiếu điều chuyển'));
    }

    const transferCode = await generateDocumentCode(TransferRequest, 'TRF', 'transfer_code');
    let createdTransfer;

    await session.withTransaction(async () => {
      const asset = await Asset.findById(asset_id).session(session);
      if (!asset) throw AppError.notFound('Không tìm thấy tài sản');

      const sameDept = asset.department_id.toString() === to_department_id.toString();
      const sameAssignee = (asset.assignee_id?.toString() || null) === (to_assignee_id?.toString() || null);
      if (sameDept && sameAssignee) {
        throw AppError.badRequest('Phòng ban đích và người nhận mới trùng hoàn toàn với hiện tại');
      }

      const [ticket] = await TransferRequest.create(
        [
          {
            transfer_code: transferCode,
            asset_id: asset._id,
            created_by: req.user.id,
            from_department_id: asset.department_id,
            from_assignee_id: asset.assignee_id,
            to_department_id,
            to_assignee_id: to_assignee_id || null,
            effective_date,
            reason,
            status: TICKET_STATUS.PENDING_APPROVAL,
          },
        ],
        { session }
      );

      await lockAsset({
        assetId: asset._id,
        allowedStatuses: [OPERATIONAL_STATUS.IN_USE, OPERATIONAL_STATUS.AVAILABLE],
        targetLockState: LOCK_STATE.LOCKED_TRANSFER,
        referenceType: LOCK_REFERENCE_TYPE.TRANSFER,
        referenceId: ticket._id,
        referenceCode: ticket.transfer_code,
        session,
      });

      createdTransfer = ticket;
    });

    res.status(201).json({ success: true, message: 'Lập phiếu điều chuyển thành công', data: createdTransfer });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

// Duyệt Bước 1: Phòng ban nguồn xác nhận cho chuyển đi
export const approveSourceTransfer = async (req, res, next) => {
  try {
    const ticket = await TransferRequest.findById(req.params.id);
    if (!ticket) return next(AppError.notFound('Không tìm thấy phiếu điều chuyển'));
    if (ticket.status !== TICKET_STATUS.PENDING_APPROVAL) {
      return next(AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu không ở trạng thái chờ duyệt'));
    }

    if (
      req.user.role === USER_ROLES.DEPT_MANAGER &&
      ticket.from_department_id.toString() !== req.user.department_id
    ) {
      return next(AppError.forbidden('Chỉ Trưởng phòng nguồn hoặc Asset Manager mới được duyệt chuyển đi'));
    }

    ticket.approvals.from_manager = { by: req.user.id, at: new Date() };
    await ticket.save();

    res.json({ success: true, message: 'Đã duyệt chuyển đi (Bước 1/2)', data: ticket });
  } catch (error) {
    next(error);
  }
};

// Duyệt Bước 2: Phòng ban đích tiếp nhận -> chuyển phiếu sang IN_TRANSIT
export const approveTargetTransfer = async (req, res, next) => {
  try {
    const ticket = await TransferRequest.findById(req.params.id);
    if (!ticket) return next(AppError.notFound('Không tìm thấy phiếu điều chuyển'));
    if (ticket.status !== TICKET_STATUS.PENDING_APPROVAL) {
      return next(AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu không ở trạng thái chờ duyệt'));
    }
    if (!ticket.approvals?.from_manager?.by) {
      return next(AppError.conflict('INVALID_STATE_TRANSITION', 'Cần hoàn tất duyệt phòng nguồn (Bước 1) trước'));
    }

    if (
      req.user.role === USER_ROLES.DEPT_MANAGER &&
      ticket.to_department_id.toString() !== req.user.department_id
    ) {
      return next(AppError.forbidden('Chỉ Trưởng phòng đích hoặc Asset Manager mới được duyệt tiếp nhận'));
    }

    ticket.approvals.to_manager = { by: req.user.id, at: new Date() };
    ticket.status = TICKET_STATUS.IN_TRANSIT;
    await ticket.save();

    res.json({ success: true, message: 'Đã duyệt tiếp nhận (Bước 2/2) — Tài sản đang điều chuyển (IN_TRANSIT)', data: ticket });
  } catch (error) {
    next(error);
  }
};

export const rejectTransfer = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { reject_reason } = req.body;
    if (!reject_reason || !reject_reason.trim()) {
      return next(AppError.badRequest('Bắt buộc nhập lý do từ chối điều chuyển'));
    }

    let updatedTicket;
    await session.withTransaction(async () => {
      const ticket = await TransferRequest.findById(req.params.id).session(session);
      if (!ticket) throw AppError.notFound('Không tìm thấy phiếu điều chuyển');
      if (![TICKET_STATUS.PENDING_APPROVAL, TICKET_STATUS.IN_TRANSIT].includes(ticket.status)) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Không thể từ chối phiếu ở trạng thái hiện tại');
      }

      await unlockAsset({
        assetId: ticket.asset_id,
        expectedReferenceId: ticket._id,
        session,
      });

      ticket.status = TICKET_STATUS.REJECTED;
      ticket.reject_reason = reject_reason.trim();
      await ticket.save({ session });
      updatedTicket = ticket;
    });

    res.json({ success: true, message: 'Đã từ chối phiếu điều chuyển và mở khóa tài sản', data: updatedTicket });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const confirmTransferReceipt = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let updatedTicket;
    await session.withTransaction(async () => {
      const ticket = await TransferRequest.findById(req.params.id).session(session);
      if (!ticket) throw AppError.notFound('Không tìm thấy phiếu điều chuyển');
      if (ticket.status !== TICKET_STATUS.IN_TRANSIT) {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Phiếu chưa ở trạng thái IN_TRANSIT');
      }

      // Kiểm tra người xác nhận nhận: nếu có to_assignee_id thì chính người đó nhận; nếu về kho phòng thì Trưởng phòng đích / Asset Manager nhận
      if (ticket.to_assignee_id) {
        if (ticket.to_assignee_id.toString() !== req.user.id) {
          throw AppError.forbidden('Chỉ nhân sự được chỉ định nhận tại đích mới có quyền xác nhận');
        }
      } else {
        const isTargetMgr =
          req.user.role === USER_ROLES.DEPT_MANAGER && ticket.to_department_id.toString() === req.user.department_id;
        const isAssetMgr = req.user.role === USER_ROLES.ASSET_MANAGER;
        if (!isTargetMgr && !isAssetMgr) {
          throw AppError.forbidden('Chỉ Trưởng phòng đích hoặc Asset Manager được xác nhận nhận tài sản về kho');
        }
      }

      const oldAsset = await Asset.findById(ticket.asset_id).session(session).lean();
      const nextStatus = ticket.to_assignee_id ? OPERATIONAL_STATUS.IN_USE : OPERATIONAL_STATUS.AVAILABLE;

      await unlockAsset({
        assetId: ticket.asset_id,
        expectedReferenceId: ticket._id,
        updates: {
          department_id: ticket.to_department_id,
          assignee_id: ticket.to_assignee_id || null,
          operational_status: nextStatus,
        },
        session,
      });

      ticket.status = TICKET_STATUS.COMPLETED;
      ticket.received_by = req.user.id;
      ticket.received_at = new Date();
      await ticket.save({ session });

      await writeAuditLog({
        assetId: ticket.asset_id,
        actorId: req.user.id,
        action: 'ASSET_TRANSFERRED',
        referenceType: LOCK_REFERENCE_TYPE.TRANSFER,
        referenceId: ticket._id,
        oldValue: {
          department_id: oldAsset.department_id,
          assignee_id: oldAsset.assignee_id,
          operational_status: oldAsset.operational_status,
        },
        newValue: {
          department_id: ticket.to_department_id,
          assignee_id: ticket.to_assignee_id,
          operational_status: nextStatus,
        },
        reason: ticket.reason,
        session,
      });

      updatedTicket = ticket;
    });

    res.json({ success: true, message: 'Xác nhận nhận điều chuyển thành công', data: updatedTicket });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const disputeTransfer = async (req, res, next) => {
  try {
    const { dispute_note } = req.body;
    if (!dispute_note || !dispute_note.trim()) {
      return next(AppError.badRequest('Bắt buộc nhập biên bản bất thường/hư hỏng khi báo tranh chấp'));
    }

    const ticket = await TransferRequest.findById(req.params.id);
    if (!ticket) return next(AppError.notFound('Không tìm thấy phiếu điều chuyển'));
    if (ticket.status !== TICKET_STATUS.IN_TRANSIT) {
      return next(AppError.conflict('INVALID_STATE_TRANSITION', 'Chỉ có thể báo tranh chấp khi phiếu đang IN_TRANSIT'));
    }

    // Giữ nguyên lock_state = LOCKED_TRANSFER để Asset Manager đối soát
    ticket.status = TICKET_STATUS.DISPUTED;
    ticket.dispute_note = dispute_note.trim();
    await ticket.save();

    res.json({
      success: true,
      message: 'Đã ghi nhận tranh chấp (DISPUTED). Tài sản tiếp tục bị khóa chờ Asset Manager đối soát.',
      data: ticket,
    });
  } catch (error) {
    next(error);
  }
};