import { Asset } from '../models/asset.model.js';
import { AuditLog } from '../models/auditLog.model.js';
import { LOCK_STATE } from '../constants/enums.js';
import { AppError } from '../utils/appError.js';

/**
 * Khóa tài sản nguyên tử (Atomic Lock) bên trong MongoDB Transaction
 */
export const lockAsset = async ({
  assetId,
  allowedStatuses,
  targetLockState,
  referenceType,
  referenceId,
  referenceCode,
  session,
}) => {
  const lockedAsset = await Asset.findOneAndUpdate(
    {
      _id: assetId,
      operational_status: { $in: allowedStatuses },
      lock_state: LOCK_STATE.UNLOCKED,
    },
    {
      $set: {
        lock_state: targetLockState,
        locked_by: {
          type: referenceType,
          id: referenceId,
          code: referenceCode,
        },
      },
    },
    { new: true, session }
  );

  if (!lockedAsset) {
    const current = await Asset.findById(assetId).session(session);
    if (!current) throw AppError.notFound('Tài sản không tồn tại');

    if (current.lock_state !== LOCK_STATE.UNLOCKED) {
      throw AppError.conflict(
        'ASSET_LOCKED',
        `Tài sản ${current.asset_code} đang bị khóa bởi chứng từ ${current.locked_by?.code || 'khác'}.`,
        {
          asset_id: current._id,
          operational_status: current.operational_status,
          lock_state: current.lock_state,
          locked_by: current.locked_by,
        }
      );
    }

    throw AppError.conflict(
      'INVALID_STATE_TRANSITION',
      `Tài sản ${current.asset_code} đang ở trạng thái ${current.operational_status}, không đủ điều kiện thực hiện thao tác này.`
    );
  }

  return lockedAsset;
};

/**
 * Mở khóa tài sản & cập nhật trạng thái sau khi hoàn tất / từ chối phiếu
 */
export const unlockAsset = async ({
  assetId,
  expectedReferenceId,
  updates = {},
  session,
}) => {
  const query = { _id: assetId };
  if (expectedReferenceId) {
    query['locked_by.id'] = expectedReferenceId;
  }

  const updated = await Asset.findOneAndUpdate(
    query,
    {
      $set: {
        ...updates,
        lock_state: LOCK_STATE.UNLOCKED,
        locked_by: { type: null, id: null, code: null },
      },
    },
    { new: true, session }
  );

  if (!updated) {
    throw AppError.conflict('UNLOCK_FAILED', 'Không thể mở khóa tài sản do sai tham chiếu chứng từ khóa.');
  }

  return updated;
};

/**
 * Ghi bản ghi Audit Log bất biến
 */
export const writeAuditLog = async ({
  assetId,
  actorId,
  action,
  referenceType = null,
  referenceId = null,
  oldValue = null,
  newValue = null,
  reason = '',
  session = null,
}) => {
  const [log] = await AuditLog.create(
    [
      {
        asset_id: assetId,
        actor_id: actorId,
        action,
        reference_type: referenceType,
        reference_id: referenceId,
        old_value: oldValue,
        new_value: newValue,
        reason,
      },
    ],
    { session }
  );
  return log;
};