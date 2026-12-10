import mongoose from 'mongoose';
import { StocktakeSession } from '../models/stocktake.model.js';
import { Asset } from '../models/asset.model.js';
import { MaintenanceRecord } from '../models/maintenance.model.js';
import { LostReport } from '../models/assetLifecycleTickets.model.js';
import {
  OPERATIONAL_STATUS,
  LOCK_STATE,
  LOCK_REFERENCE_TYPE,
  TICKET_STATUS,
  USER_ROLES,
} from '../constants/enums.js';
import { unlockAsset, writeAuditLog } from '../services/assetLock.service.js';
import { generateDocumentCode } from '../utils/codeGenerator.js';
import { AppError } from '../utils/appError.js';

export const getStocktakes = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role === USER_ROLES.DEPT_MANAGER) {
      filter.$or = [{ scope_type: 'ALL' }, { department_id: req.user.department_id }];
    }

    const sessions = await StocktakeSession.find(filter)
      .select('-items')
      .populate('department_id', 'code name')
      .populate('created_by', 'employee_code full_name')
      .sort({ created_at: -1 })
      .lean();

    res.json({ success: true, data: sessions });
  } catch (error) {
    next(error);
  }
};

export const getStocktakeById = async (req, res, next) => {
  try {
    const sessionDoc = await StocktakeSession.findById(req.params.id)
      .populate('department_id', 'code name')
      .populate('created_by', 'employee_code full_name')
      .populate('items.asset_id', 'asset_code name serial_number operational_status lock_state locked_by')
      .populate('items.expected_department_id', 'code name')
      .populate('items.expected_assignee_id', 'employee_code full_name')
      .lean();

    if (!sessionDoc) return next(AppError.notFound('Không tìm thấy đợt kiểm kê'));

    res.json({ success: true, data: sessionDoc });
  } catch (error) {
    next(error);
  }
};

export const createAndStartStocktake = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { title, scope_type, department_id = null, location_code = null, start_date, end_date } = req.body;
    if (!title || !scope_type || !start_date || !end_date) {
      return next(AppError.badRequest('Vui lòng điền đầy đủ thông tin đợt kiểm kê'));
    }
    if (scope_type === 'DEPARTMENT' && !department_id) {
      return next(AppError.badRequest('Vui lòng chọn phòng ban cần kiểm kê'));
    }
    if (scope_type === 'LOCATION' && !location_code) {
      return next(AppError.badRequest('Vui lòng chọn vị trí cần kiểm kê'));
    }

    const code = await generateDocumentCode(StocktakeSession, 'STK', 'stocktake_code');
    let createdSession;

    await session.withTransaction(async () => {
      // Kiểm tra trùng đợt kiểm kê IN_PROGRESS cùng phạm vi
      const overlapQuery = { status: 'IN_PROGRESS' };
      if (scope_type === 'DEPARTMENT') {
        overlapQuery.$or = [{ scope_type: 'ALL' }, { scope_type: 'DEPARTMENT', department_id }];
      } else if (scope_type === 'LOCATION') {
        overlapQuery.$or = [{ scope_type: 'ALL' }, { scope_type: 'LOCATION', location_code }];
      }
      const existingActive = await StocktakeSession.findOne(overlapQuery).session(session);
      if (existingActive) {
        throw AppError.conflict(
          'STOCKTAKE_OVERLAP',
          `Đang có đợt kiểm kê ${existingActive.stocktake_code} mở trùng phạm vi này.`
        );
      }

      // Lọc tài sản thuộc phạm vi (chưa thanh lý)
      const assetFilter = { operational_status: { $ne: OPERATIONAL_STATUS.DISPOSED } };
      if (scope_type === 'DEPARTMENT') assetFilter.department_id = department_id;
      if (scope_type === 'LOCATION') assetFilter.location_code = location_code;

      const assets = await Asset.find(assetFilter).session(session);
      if (assets.length === 0) {
        throw AppError.badRequest('Không có tài sản nào đang hoạt động thuộc phạm vi kiểm kê đã chọn');
      }

      const [stk] = await StocktakeSession.create(
        [
          {
            stocktake_code: code,
            title,
            scope_type,
            department_id: scope_type === 'DEPARTMENT' ? department_id : null,
            location_code: scope_type === 'LOCATION' ? location_code : null,
            start_date,
            end_date,
            status: 'IN_PROGRESS',
            created_by: req.user.id,
            items: [],
          },
        ],
        { session }
      );

      const snapshotItems = [];
      for (const asset of assets) {
        const isFree = asset.lock_state === LOCK_STATE.UNLOCKED;
        if (isFree) {
          asset.lock_state = LOCK_STATE.LOCKED_STOCKTAKE;
          asset.locked_by = {
            type: LOCK_REFERENCE_TYPE.STOCKTAKE,
            id: stk._id,
            code: stk.stocktake_code,
          };
          await asset.save({ session });
        }

        snapshotItems.push({
          asset_id: asset._id,
          expected_department_id: asset.department_id,
          expected_assignee_id: asset.assignee_id,
          expected_status: asset.operational_status,
          is_locked_by_other_flow: !isFree,
          other_flow_code: !isFree ? asset.locked_by?.code || 'LOCKED' : null,
          result: 'PENDING',
        });
      }

      stk.items = snapshotItems;
      await stk.save({ session });
      createdSession = stk;
    });

    res.status(201).json({
      success: true,
      message: `Đã mở đợt kiểm kê ${code} và chụp snapshot ${createdSession.items.length} tài sản`,
      data: createdSession,
    });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const updateStocktakeItem = async (req, res, next) => {
  try {
    const { id, assetId } = req.params;
    const { result, note = '' } = req.body;

    if (!['MATCHED', 'MISPLACED', 'DAMAGED', 'MISSING'].includes(result)) {
      return next(AppError.badRequest('Kết quả kiểm kê phải là MATCHED, MISPLACED, DAMAGED hoặc MISSING'));
    }
    if (result !== 'MATCHED' && !note.trim()) {
      return next(AppError.badRequest('Bắt buộc nhập ghi chú chi tiết khi tài sản có chênh lệch'));
    }

    const stk = await StocktakeSession.findById(id);
    if (!stk) return next(AppError.notFound('Không tìm thấy đợt kiểm kê'));
    if (stk.status !== 'IN_PROGRESS') {
      return next(AppError.conflict('INVALID_STATE_TRANSITION', 'Đợt kiểm kê đã chốt, không thể chỉnh sửa'));
    }

    const item = stk.items.find((i) => i.asset_id.toString() === assetId);
    if (!item) return next(AppError.notFound('Tài sản không nằm trong đợt kiểm kê này'));
    if (item.is_locked_by_other_flow) {
      return next(
        AppError.conflict(
          'ASSET_LOCKED',
          `Tài sản đang vướng giao dịch dở dang (${item.other_flow_code}) từ trước khi mở kiểm kê.`
        )
      );
    }

    item.result = result;
    item.note = note.trim();
    item.checked_by = req.user.id;
    item.checked_at = new Date();

    await stk.save();
    res.json({ success: true, message: 'Cập nhật kết quả kiểm kê thành công', data: item });
  } catch (error) {
    next(error);
  }
};

export const completeStocktake = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    let summary;
    await session.withTransaction(async () => {
      const stk = await StocktakeSession.findById(req.params.id).session(session);
      if (!stk) throw AppError.notFound('Không tìm thấy đợt kiểm kê');
      if (stk.status !== 'IN_PROGRESS') {
        throw AppError.conflict('INVALID_STATE_TRANSITION', 'Đợt kiểm kê này đã hoàn tất trước đó');
      }

      const uncheckedCount = stk.items.filter((i) => !i.is_locked_by_other_flow && i.result === 'PENDING').length;
      if (uncheckedCount > 0) {
        throw AppError.conflict(
          'INCOMPLETE_STOCKTAKE',
          `Còn ${uncheckedCount} tài sản chưa cập nhật kết quả kiểm kê. Vui lòng hoàn tất trước khi chốt sổ.`
        );
      }

      const generatedFollowUps = [];

      for (const item of stk.items) {
        if (item.is_locked_by_other_flow) continue;

        if (item.result === 'MATCHED' || item.result === 'MISPLACED') {
          await unlockAsset({
            assetId: item.asset_id,
            expectedReferenceId: stk._id,
            session,
          });
        } else if (item.result === 'DAMAGED') {
          // Mở khóa kiểm kê & chuyển sang UNDER_MAINTENANCE + sinh phiếu bảo trì tự động
          await unlockAsset({
            assetId: item.asset_id,
            expectedReferenceId: stk._id,
            updates: { operational_status: OPERATIONAL_STATUS.UNDER_MAINTENANCE },
            session,
          });

          const mntCode = await generateDocumentCode(MaintenanceRecord, 'MNT', 'maintenance_code');
          await MaintenanceRecord.create(
            [
              {
                maintenance_code: mntCode,
                asset_id: item.asset_id,
                created_by: req.user.id,
                type: 'CORRECTIVE',
                issue_description: `[Từ kiểm kê ${stk.stocktake_code}] ${item.note}`,
                status: TICKET_STATUS.IN_PROGRESS,
                accepted_by: req.user.id,
                started_at: new Date(),
              },
            ],
            { session }
          );
          generatedFollowUps.push({ type: 'MAINTENANCE', code: mntCode, asset_id: item.asset_id });
        } else if (item.result === 'MISSING') {
          // Chuyển thẳng khóa sang LOCKED_DISPOSAL + sinh biên bản báo mất tự động
          const lstCode = await generateDocumentCode(LostReport, 'LST', 'lost_code');
          const [lostDoc] = await LostReport.create(
            [
              {
                lost_code: lstCode,
                asset_id: item.asset_id,
                reported_by: req.user.id,
                incident_date: new Date(),
                incident_location: stk.location_code || 'Kiểm kê định kỳ',
                description: `[Từ kiểm kê ${stk.stocktake_code}] ${item.note}`,
                status: TICKET_STATUS.INVESTIGATING,
              },
            ],
            { session }
          );

          await Asset.findByIdAndUpdate(
            item.asset_id,
            {
              $set: {
                lock_state: LOCK_STATE.LOCKED_DISPOSAL,
                locked_by: { type: LOCK_REFERENCE_TYPE.LOST_REPORT, id: lostDoc._id, code: lstCode },
              },
            },
            { session }
          );
          generatedFollowUps.push({ type: 'LOST_REPORT', code: lstCode, asset_id: item.asset_id });
        }

        await writeAuditLog({
          assetId: item.asset_id,
          actorId: req.user.id,
          action: 'STOCKTAKE_COMPLETED',
          referenceType: LOCK_REFERENCE_TYPE.STOCKTAKE,
          referenceId: stk._id,
          newValue: { stocktake_code: stk.stocktake_code, result: item.result },
          reason: item.note || 'Khớp kiểm kê định kỳ',
          session,
        });
      }

      stk.status = 'COMPLETED';
      stk.completed_by = req.user.id;
      stk.completed_at = new Date();
      await stk.save({ session });

      summary = {
        stocktake: stk,
        stats: {
          total: stk.items.length,
          matched: stk.items.filter((i) => i.result === 'MATCHED').length,
          misplaced: stk.items.filter((i) => i.result === 'MISPLACED').length,
          damaged: stk.items.filter((i) => i.result === 'DAMAGED').length,
          missing: stk.items.filter((i) => i.result === 'MISSING').length,
        },
        generated_follow_ups: generatedFollowUps,
      };
    });

    res.json({ success: true, message: 'Chốt đợt kiểm kê thành công', data: summary });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};