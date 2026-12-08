import mongoose from 'mongoose';
import { Asset } from '../models/asset.model.js';
import { AuditLog } from '../models/auditLog.model.js';
import { OPERATIONAL_STATUS, LOCK_STATE, USER_ROLES } from '../constants/enums.js';
import { writeAuditLog } from '../services/assetLock.service.js';
import { AppError } from '../utils/appError.js';

export const getAssets = async (req, res, next) => {
  try {
    const { status, lock_state, category_id, department_id, search, page = 1, limit = 20 } = req.query;

    const filter = { ...req.scopeFilter };

    if (status) filter.operational_status = status;
    if (lock_state) filter.lock_state = lock_state;
    if (category_id) filter.category_id = category_id;
    if (department_id && (req.user.role === USER_ROLES.ASSET_MANAGER || req.user.role === USER_ROLES.SYSTEM_ADMIN)) {
      filter.department_id = department_id;
    }
    if (search) {
      filter.$or = [
        { asset_code: { $regex: search, $options: 'i' } },
        { name: { $regex: search, $options: 'i' } },
        { serial_number: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [items, total] = await Promise.all([
      Asset.find(filter)
        .populate('category_id', 'code name')
        .populate('department_id', 'code name')
        .populate('assignee_id', 'employee_code full_name email')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Asset.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: items,
      meta: {
        page: Number(page),
        limit: Number(limit),
        total,
        totalPages: Math.ceil(total / Number(limit)),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAssetById = async (req, res, next) => {
  try {
    const asset = await Asset.findOne({ _id: req.params.id, ...req.scopeFilter })
      .populate('category_id', 'code name default_useful_life_months')
      .populate('department_id', 'code name locations')
      .populate('assignee_id', 'employee_code full_name email')
      .lean();

    if (!asset) {
      return next(AppError.notFound('Không tìm thấy tài sản hoặc bạn không có quyền xem tài sản này'));
    }

    const recentLogs = await AuditLog.find({ asset_id: asset._id })
      .populate('actor_id', 'employee_code full_name role')
      .sort({ created_at: -1 })
      .limit(20)
      .lean();

    res.json({
      success: true,
      data: { ...asset, audit_logs: recentLogs },
    });
  } catch (error) {
    next(error);
  }
};

export const createAsset = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const {
      asset_code,
      name,
      category_id,
      serial_number,
      department_id,
      location_code,
      original_cost,
      salvage_value = 0,
      purchase_date,
      depreciation_start_date,
      useful_life_months,
      notes = '',
    } = req.body;

    if (!asset_code || !name || !category_id || !department_id || !original_cost || !purchase_date || !depreciation_start_date || !useful_life_months) {
      return next(AppError.badRequest('Vui lòng điền đầy đủ các trường thông tin bắt buộc của tài sản'));
    }

    if (Number(original_cost) <= 0 || Number(salvage_value) < 0 || Number(salvage_value) >= Number(original_cost)) {
      return next(AppError.badRequest('Nguyên giá phải > 0 và Giá trị thu hồi phải thỏa mãn 0 <= salvage_value < original_cost'));
    }

    if (new Date(depreciation_start_date) < new Date(purchase_date)) {
      return next(AppError.badRequest('Ngày bắt đầu tính khấu hao không được trước ngày mua tài sản'));
    }

    const monthlyDepreciation = Number(((original_cost - salvage_value) / useful_life_months).toFixed(2));

    let createdAsset;
    await session.withTransaction(async () => {
      const [asset] = await Asset.create(
        [
          {
            asset_code,
            name,
            category_id,
            serial_number: serial_number || undefined,
            department_id,
            location_code: location_code || null,
            assignee_id: null,
            financials: {
              original_cost,
              salvage_value,
              purchase_date,
              depreciation_start_date,
              useful_life_months,
              depreciation_method: 'STRAIGHT_LINE',
              monthly_depreciation: monthlyDepreciation,
              accumulated_depreciation: 0,
              current_nbv: original_cost,
            },
            operational_status: OPERATIONAL_STATUS.AVAILABLE,
            lock_state: LOCK_STATE.UNLOCKED,
            locked_by: { type: null, id: null, code: null },
            notes,
          },
        ],
        { session }
      );

      await writeAuditLog({
        assetId: asset._id,
        actorId: req.user.id,
        action: 'ASSET_CREATED',
        newValue: {
          asset_code: asset.asset_code,
          name: asset.name,
          original_cost,
          operational_status: OPERATIONAL_STATUS.AVAILABLE,
        },
        reason: 'Tiếp nhận hồ sơ tài sản cố định mới',
        session,
      });

      createdAsset = asset;
    });

    res.status(201).json({
      success: true,
      message: 'Tạo hồ sơ tài sản thành công',
      data: createdAsset,
    });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};