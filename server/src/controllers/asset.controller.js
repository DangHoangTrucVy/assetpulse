import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { Asset } from '../models/asset.model.js';
import { AuditLog } from '../models/auditLog.model.js';
import { OPERATIONAL_STATUS, LOCK_STATE, USER_ROLES } from '../constants/enums.js';
import { writeAuditLog } from '../services/assetLock.service.js';
import { AppError } from '../utils/appError.js';

const ALLOWED_IMAGE_MIMES = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const uploadAssetImage = async (req, res, next) => {
  try {
    const { data_url } = req.body;
    if (!data_url || typeof data_url !== 'string') {
      return next(AppError.badRequest('Vui lòng chọn tệp ảnh hợp lệ để tải lên'));
    }

    const match = data_url.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (!match) {
      return next(AppError.badRequest('Định dạng ảnh không hợp lệ (chỉ hỗ trợ JPG, PNG, WEBP, GIF)'));
    }

    const mime = match[1].toLowerCase();
    const ext = ALLOWED_IMAGE_MIMES[mime];
    if (!ext) {
      return next(AppError.badRequest('Chỉ chấp nhận định dạng ảnh JPG, PNG, WEBP hoặc GIF'));
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length > 5 * 1024 * 1024) {
      return next(AppError.badRequest('Dung lượng ảnh tối đa là 5MB'));
    }

    const uploadDir = path.resolve('uploads', 'assets');
    await fs.mkdir(uploadDir, { recursive: true });

    const filename = `asset-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    await fs.writeFile(path.join(uploadDir, filename), buffer);

    res.status(201).json({
      success: true,
      message: 'Tải ảnh thiết bị lên thành công',
      data: {
        image_url: `/uploads/assets/${filename}`,
      },
    });
  } catch (error) {
    next(error);
  }
};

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
      image_url = '',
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
            image_url: typeof image_url === 'string' ? image_url.trim() : '',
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

export const updateAsset = async (req, res, next) => {
  try {
    const { name, location_code, notes, image_url } = req.body;
    const asset = await Asset.findById(req.params.id);
    if (!asset) {
      return next(AppError.notFound('Không tìm thấy tài sản'));
    }
    if (asset.operational_status === OPERATIONAL_STATUS.DISPOSED) {
      return next(AppError.conflict('ASSET_DISPOSED', 'Tài sản đã thanh lý vĩnh viễn, không thể chỉnh sửa.'));
    }

    const oldValue = {
      name: asset.name,
      location_code: asset.location_code,
      image_url: asset.image_url,
      notes: asset.notes,
    };

    if (name !== undefined && name.trim()) asset.name = name.trim();
    if (location_code !== undefined) asset.location_code = location_code || null;
    if (notes !== undefined) asset.notes = notes;
    if (image_url !== undefined) asset.image_url = typeof image_url === 'string' ? image_url.trim() : '';

    await asset.save();

    await writeAuditLog({
      assetId: asset._id,
      actorId: req.user.id,
      action: 'ASSET_UPDATED',
      oldValue,
      newValue: {
        name: asset.name,
        location_code: asset.location_code,
        image_url: asset.image_url,
        notes: asset.notes,
      },
      reason: 'Cập nhật thông tin / hình ảnh thiết bị',
    });

    res.json({
      success: true,
      message: 'Cập nhật hồ sơ tài sản thành công',
      data: asset,
    });
  } catch (error) {
    next(error);
  }
};