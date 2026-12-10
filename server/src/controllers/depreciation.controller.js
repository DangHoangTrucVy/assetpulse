import mongoose from 'mongoose';
import { DepreciationPeriod, DepreciationEntry } from '../models/depreciation.model.js';
import { Asset } from '../models/asset.model.js';
import { OPERATIONAL_STATUS } from '../constants/enums.js';
import { writeAuditLog } from '../services/assetLock.service.js';
import { AppError } from '../utils/appError.js';

export const getDepreciationPeriods = async (req, res, next) => {
  try {
    const periods = await DepreciationPeriod.find()
      .populate('generated_by', 'employee_code full_name')
      .populate('posted_by', 'employee_code full_name')
      .sort({ period_key: -1 })
      .lean();
    res.json({ success: true, data: periods });
  } catch (error) {
    next(error);
  }
};

export const getDepreciationPeriodDetail = async (req, res, next) => {
  try {
    const { periodKey } = req.params;
    const period = await DepreciationPeriod.findOne({ period_key: periodKey }).lean();
    if (!period) return next(AppError.notFound(`Chưa có dữ liệu khấu hao cho kỳ ${periodKey}`));

    const entries = await DepreciationEntry.find({ period_key: periodKey })
      .populate('asset_id', 'asset_code name serial_number department_id operational_status')
      .sort({ created_at: 1 })
      .lean();

    res.json({ success: true, data: { period, entries } });
  } catch (error) {
    next(error);
  }
};

export const generateDepreciationDraft = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { periodKey } = req.params;
    if (!/^\d{4}-\d{2}$/.test(periodKey)) {
      return next(AppError.badRequest('Định dạng kỳ khấu hao phải là YYYY-MM (ví dụ: 2026-11)'));
    }

    const [year, month] = periodKey.split('-').map(Number);
    const endOfPeriod = new Date(Date.UTC(year, month, 0, 23, 59, 59));

    let summary;
    await session.withTransaction(async () => {
      const existingPeriod = await DepreciationPeriod.findOne({ period_key: periodKey }).session(session);
      if (existingPeriod && existingPeriod.status === 'POSTED') {
        throw AppError.conflict('PERIOD_ALREADY_POSTED', `Kỳ khấu hao ${periodKey} đã chốt sổ (POSTED), không thể chạy lại.`);
      }

      // Xóa bản nháp cũ nếu bấm tính lại (Recalculate)
      await DepreciationEntry.deleteMany({ period_key: periodKey, status: 'DRAFT' }).session(session);

      // Lọc tài sản đủ điều kiện khấu hao trong kỳ
      const eligibleAssets = await Asset.find({
        operational_status: { $ne: OPERATIONAL_STATUS.DISPOSED },
        'financials.depreciation_start_date': { $lte: endOfPeriod },
      }).session(session);

      const entriesToInsert = [];
      let totalAmount = 0;

      for (const asset of eligibleAssets) {
        const { original_cost, salvage_value, monthly_depreciation, accumulated_depreciation, current_nbv } =
          asset.financials;

        const remainingDepreciable = Math.max(0, current_nbv - salvage_value);
        const depAmount = Number(Math.min(monthly_depreciation, remainingDepreciable).toFixed(2));
        const accAfter = Number((accumulated_depreciation + depAmount).toFixed(2));
        const nbvAfter = Number((original_cost - accAfter).toFixed(2));

        totalAmount += depAmount;
        entriesToInsert.push({
          period_key: periodKey,
          asset_id: asset._id,
          original_cost_snapshot: original_cost,
          salvage_value_snapshot: salvage_value,
          nbv_before: current_nbv,
          depreciation_amount: depAmount,
          accumulated_after: accAfter,
          nbv_after: nbvAfter,
          status: 'DRAFT',
        });
      }

      if (entriesToInsert.length > 0) {
        await DepreciationEntry.insertMany(entriesToInsert, { session });
      }

      const periodDoc = await DepreciationPeriod.findOneAndUpdate(
        { period_key: periodKey },
        {
          $set: {
            status: 'DRAFT',
            total_assets: entriesToInsert.length,
            total_depreciation_amount: Number(totalAmount.toFixed(2)),
            generated_by: req.user.id,
          },
        },
        { upsert: true, new: true, session }
      );

      summary = { period: periodDoc, count: entriesToInsert.length };
    });

    res.json({ success: true, message: `Đã tạo bảng tính khấu hao nháp kỳ ${periodKey}`, data: summary });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};

export const postDepreciationPeriod = async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const { periodKey } = req.params;
    let postedPeriod;

    await session.withTransaction(async () => {
      const period = await DepreciationPeriod.findOne({ period_key: periodKey }).session(session);
      if (!period) throw AppError.notFound(`Chưa tạo bảng tính nháp cho kỳ ${periodKey}`);
      if (period.status === 'POSTED') {
        throw AppError.conflict('PERIOD_ALREADY_POSTED', `Kỳ ${periodKey} đã được chốt sổ trước đó`);
      }

      const entries = await DepreciationEntry.find({ period_key: periodKey, status: 'DRAFT' }).session(session);

      for (const entry of entries) {
        await Asset.findByIdAndUpdate(
          entry.asset_id,
          {
            $set: {
              'financials.accumulated_depreciation': entry.accumulated_after,
              'financials.current_nbv': entry.nbv_after,
            },
          },
          { session }
        );

        entry.status = 'POSTED';
        await entry.save({ session });

        await writeAuditLog({
          assetId: entry.asset_id,
          actorId: req.user.id,
          action: 'DEPRECIATION_POSTED',
          oldValue: { current_nbv: entry.nbv_before },
          newValue: {
            period_key: periodKey,
            depreciation_amount: entry.depreciation_amount,
            accumulated_depreciation: entry.accumulated_after,
            current_nbv: entry.nbv_after,
          },
          reason: `Chốt khấu hao kỳ ${periodKey}`,
          session,
        });
      }

      period.status = 'POSTED';
      period.posted_by = req.user.id;
      period.posted_at = new Date();
      await period.save({ session });
      postedPeriod = period;
    });

    res.json({ success: true, message: `Chốt sổ kỳ khấu hao ${periodKey} thành công`, data: postedPeriod });
  } catch (error) {
    next(error);
  } finally {
    session.endSession();
  }
};