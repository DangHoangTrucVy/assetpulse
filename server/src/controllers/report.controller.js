import mongoose from 'mongoose';
import { Asset } from '../models/asset.model.js';
import { AuditLog } from '../models/auditLog.model.js';
import { AllocationRequest } from '../models/allocationRequest.model.js';
import { TransferRequest } from '../models/transferRequest.model.js';
import { DisposalRequest, AdjustmentRequest } from '../models/assetLifecycleTickets.model.js';
import { TICKET_STATUS, USER_ROLES } from '../constants/enums.js';

export const getDashboardSummary = async (req, res, next) => {
  try {
    const matchStage = {};
    if (req.user.role === USER_ROLES.DEPT_MANAGER) {
      matchStage.department_id = new mongoose.Types.ObjectId(req.user.department_id);
    }

    const [statusBreakdown, departmentValuation, pendingCounts] = await Promise.all([
      // 1. Thống kê số lượng & giá trị theo trạng thái vận hành
      Asset.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$operational_status',
            count: { $sum: 1 },
            total_original_cost: { $sum: '$financials.original_cost' },
            total_accumulated_dep: { $sum: '$financials.accumulated_depreciation' },
            total_nbv: { $sum: '$financials.current_nbv' },
          },
        },
      ]),

      // 2. Giá trị tài sản theo từng Phòng ban
      Asset.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: '$department_id',
            asset_count: { $sum: 1 },
            total_original_cost: { $sum: '$financials.original_cost' },
            total_nbv: { $sum: '$financials.current_nbv' },
          },
        },
        {
          $lookup: {
            from: 'departments',
            localField: '_id',
            foreignField: '_id',
            as: 'department',
          },
        },
        { $unwind: { path: '$department', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            department_id: '$_id',
            department_code: '$department.code',
            department_name: '$department.name',
            asset_count: 1,
            total_original_cost: 1,
            total_nbv: 1,
          },
        },
      ]),

      // 3. Số lượng phiếu đang chờ xử lý
      Promise.all([
        AllocationRequest.countDocuments({ status: { $in: [TICKET_STATUS.PENDING_APPROVAL, TICKET_STATUS.WAITING_HANDOVER] } }),
        TransferRequest.countDocuments({ status: { $in: [TICKET_STATUS.PENDING_APPROVAL, TICKET_STATUS.IN_TRANSIT, TICKET_STATUS.DISPUTED] } }),
        DisposalRequest.countDocuments({ status: TICKET_STATUS.PENDING_APPROVAL }),
        AdjustmentRequest.countDocuments({ status: TICKET_STATUS.PENDING_APPROVAL }),
      ]),
    ]);

    const totals = statusBreakdown.reduce(
      (acc, cur) => {
        acc.total_assets += cur.count;
        acc.total_original_cost += cur.total_original_cost;
        acc.total_accumulated_dep += cur.total_accumulated_dep;
        acc.total_nbv += cur.total_nbv;
        return acc;
      },
      { total_assets: 0, total_original_cost: 0, total_accumulated_dep: 0, total_nbv: 0 }
    );

    res.json({
      success: true,
      data: {
        totals,
        status_breakdown: statusBreakdown,
        department_valuation: departmentValuation,
        pending_tickets: {
          allocations: pendingCounts[0],
          transfers: pendingCounts[1],
          disposals: pendingCounts[2],
          adjustments: pendingCounts[3],
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAuditLogs = async (req, res, next) => {
  try {
    const { asset_id, actor_id, action, page = 1, limit = 30 } = req.query;
    const filter = {};

    if (asset_id) filter.asset_id = asset_id;
    if (actor_id) filter.actor_id = actor_id;
    if (action) filter.action = action;

    // DEPT_MANAGER chỉ xem audit log của các tài sản thuộc phòng mình
    if (req.user.role === USER_ROLES.DEPT_MANAGER) {
      const deptAssetIds = await Asset.find({ department_id: req.user.department_id }).distinct('_id');
      if (filter.asset_id) {
        const allowed = deptAssetIds.some((id) => id.toString() === filter.asset_id);
        if (!allowed) return res.json({ success: true, data: [], meta: { page: 1, limit: Number(limit), total: 0, totalPages: 0 } });
      } else {
        filter.asset_id = { $in: deptAssetIds };
      }
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate('asset_id', 'asset_code name')
        .populate('actor_id', 'employee_code full_name role')
        .sort({ created_at: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: logs,
      meta: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / Number(limit)) },
    });
  } catch (error) {
    next(error);
  }
};