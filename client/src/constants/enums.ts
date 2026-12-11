import type {
  Asset,
  AuthUser,
  LockReferenceType,
  LockState,
  OperationalStatus,
  TicketStatus,
  UserRole,
} from '../types';

export const ROLE_META: Record<UserRole, { label: string; shortLabel: string; className: string }> = {
  SYSTEM_ADMIN: {
    label: 'Quản trị hệ thống',
    shortLabel: 'Quản trị viên',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
  ASSET_MANAGER: {
    label: 'Quản lý tài sản',
    shortLabel: 'Quản lý TS',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  DEPT_MANAGER: {
    label: 'Trưởng phòng',
    shortLabel: 'Trưởng phòng',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  EMPLOYEE: {
    label: 'Nhân viên',
    shortLabel: 'Nhân viên',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
};

export const OPERATIONAL_STATUS_META: Record<
  OperationalStatus,
  { label: string; dotColor: string; className: string; chartColor: string }
> = {
  AVAILABLE: {
    label: 'Sẵn sàng cấp phát',
    dotColor: 'bg-emerald-500',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    chartColor: '#10b981',
  },
  IN_USE: {
    label: 'Đang sử dụng',
    dotColor: 'bg-blue-500',
    className: 'bg-blue-50 text-blue-700 border-blue-200',
    chartColor: '#3b82f6',
  },
  UNDER_MAINTENANCE: {
    label: 'Đang bảo trì',
    dotColor: 'bg-amber-500',
    className: 'bg-amber-50 text-amber-700 border-amber-200',
    chartColor: '#f59e0b',
  },
  DISPOSED: {
    label: 'Đã thanh lý',
    dotColor: 'bg-rose-500',
    className: 'bg-slate-100 text-slate-600 border-slate-300',
    chartColor: '#64748b',
  },
};

export const LOCK_STATE_META: Record<LockState, { label: string; className: string }> = {
  UNLOCKED: {
    label: 'Tự do',
    className: 'bg-slate-50 text-slate-600 border-slate-200',
  },
  LOCKED_ALLOCATION: {
    label: 'Khóa Cấp phát',
    className: 'bg-purple-50 text-purple-700 border-purple-200',
  },
  LOCKED_TRANSFER: {
    label: 'Khóa Vận hành',
    className: 'bg-orange-50 text-orange-700 border-orange-200',
  },
  LOCKED_ADJUSTMENT: {
    label: 'Khóa Điều chỉnh giá',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  LOCKED_DISPOSAL: {
    label: 'Khóa Thanh lý / Mất',
    className: 'bg-red-50 text-red-700 border-red-200',
  },
  LOCKED_STOCKTAKE: {
    label: 'Khóa Kiểm kê',
    className: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  },
};

export const TICKET_STATUS_META: Record<TicketStatus, { label: string; className: string }> = {
  REPORTED: { label: 'Mới báo hỏng', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  PENDING_APPROVAL: { label: 'Chờ phê duyệt', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  WAITING_HANDOVER: { label: 'Chờ xuất giao', className: 'bg-purple-50 text-purple-700 border-purple-200' },
  PENDING_RECEIPT: { label: 'Chờ xác nhận nhận', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  IN_TRANSIT: { label: 'Đang điều chuyển', className: 'bg-sky-50 text-sky-700 border-sky-200' },
  IN_PROGRESS: { label: 'Đang xử lý', className: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  DISPUTED: { label: 'Tranh chấp', className: 'bg-red-50 text-red-700 border-red-300' },
  INVESTIGATING: { label: 'Đang điều tra', className: 'bg-orange-50 text-orange-700 border-orange-200' },
  COMPLETED: { label: 'Hoàn tất', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  REJECTED: { label: 'Đã từ chối', className: 'bg-rose-50 text-rose-700 border-rose-200' },
  CANCELLED: { label: 'Đã hủy', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  FOUND_RESOLVED: { label: 'Đã tìm thấy', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  CONFIRMED_LOST: { label: 'Xác nhận mất', className: 'bg-red-50 text-red-700 border-red-200' },
};

export const AUDIT_ACTION_LABELS: Record<string, string> = {
  ASSET_CREATED: 'Tiếp nhận tài sản mới',
  ASSET_UPDATED: 'Cập nhật thông tin / hình ảnh',
  ASSET_ALLOCATED: 'Hoàn tất cấp phát',
  ASSET_TRANSFERRED: 'Hoàn tất điều chuyển',
  ASSET_RETURNED: 'Nghiệm thu thu hồi',
  MAINTENANCE_STARTED: 'Bắt đầu bảo trì',
  MAINTENANCE_COMPLETED: 'Hoàn tất bảo trì',
  DEPRECIATION_POSTED: 'Chốt khấu hao kỳ',
  ASSET_ADJUSTED: 'Điều chỉnh nguyên giá / KH',
  ASSET_DISPOSED: 'Thanh lý tài sản',
  ASSET_FOUND: 'Tìm thấy tài sản báo mất',
  ASSET_LOST_CONFIRMED: 'Xác nhận mất tài sản',
  STOCKTAKE_COMPLETED: 'Hoàn tất kiểm kê',
};

export function getLockReferenceLink(type?: LockReferenceType | null, id?: string | null, code?: string | null): string {
  const query = code ? `?code=${encodeURIComponent(code)}` : '';
  switch (type) {
    case 'ALLOCATION':
      return `/operations/allocations${query}`;
    case 'TRANSFER':
      return `/operations/transfers${query}`;
    case 'RETURN':
      return `/operations/returns${query}`;
    case 'MAINTENANCE':
      return `/operations/maintenances${query}`;
    case 'ADJUSTMENT':
      return `/accounting/adjustments${query}`;
    case 'DISPOSAL':
      return `/operations/disposals${query}`;
    case 'LOST_REPORT':
      return `/operations/lost-reports${query}`;
    case 'STOCKTAKE':
      return id ? `/stocktakes/${id}` : '/stocktakes';
    default:
      return '/assets';
  }
}

export type AssetActionType =
  | 'ALLOCATE'
  | 'TRANSFER'
  | 'RETURN'
  | 'REPORT_INCIDENT'
  | 'ADJUST'
  | 'DISPOSE'
  | 'REPORT_LOST';

export interface ActionGuardResult {
  visible: boolean;
  allowed: boolean;
  reason?: string;
}

/**
 * State-Driven UI Guard bám sát Bảng 3 SDS Part 3
 */
export function canPerformAssetAction(
  action: AssetActionType,
  asset: Asset,
  user: AuthUser | null
): ActionGuardResult {
  if (!user) return { visible: false, allowed: false };
  const role = user.role;
  const status = asset.operational_status;
  const isUnlocked = asset.lock_state === 'UNLOCKED';
  const lockMsg = asset.locked_by?.code
    ? `Tài sản đang bị khóa bởi chứng từ ${asset.locked_by.code}.`
    : `Tài sản đang bị khóa bởi một giao dịch khác.`;

  const assigneeId = typeof asset.assignee_id === 'object' ? asset.assignee_id?._id : asset.assignee_id;
  const isOwner = assigneeId === user.id;

  switch (action) {
    case 'ALLOCATE': {
      const visible = role === 'ASSET_MANAGER';
      if (!visible) return { visible: false, allowed: false };
      if (status !== 'AVAILABLE') {
        return {
          visible: true,
          allowed: false,
          reason: `Chỉ cấp phát tài sản đang sẵn sàng (hiện tại: ${OPERATIONAL_STATUS_META[status].label}).`,
        };
      }
      if (!isUnlocked) return { visible: true, allowed: false, reason: lockMsg };
      return { visible: true, allowed: true };
    }

    case 'TRANSFER': {
      const visible = role === 'DEPT_MANAGER' || role === 'ASSET_MANAGER';
      if (!visible) return { visible: false, allowed: false };
      if (status !== 'IN_USE' && status !== 'AVAILABLE') {
        return {
          visible: true,
          allowed: false,
          reason: `Không thể điều chuyển tài sản đang ${OPERATIONAL_STATUS_META[status].label}.`,
        };
      }
      if (!isUnlocked) return { visible: true, allowed: false, reason: lockMsg };
      return { visible: true, allowed: true };
    }

    case 'RETURN': {
      const visible = role === 'ASSET_MANAGER' || (role === 'EMPLOYEE' && isOwner);
      if (!visible) return { visible: false, allowed: false };
      if (status !== 'IN_USE') {
        return { visible: true, allowed: false, reason: 'Chỉ thu hồi hoặc trả tài sản đang sử dụng.' };
      }
      if (!isUnlocked) return { visible: true, allowed: false, reason: lockMsg };
      return { visible: true, allowed: true };
    }

    case 'REPORT_INCIDENT': {
      const visible = role === 'EMPLOYEE' || role === 'DEPT_MANAGER' || role === 'ASSET_MANAGER';
      if (!visible) return { visible: false, allowed: false };
      if (status !== 'IN_USE' && status !== 'AVAILABLE') {
        return {
          visible: true,
          allowed: false,
          reason: `Không thể báo hỏng khi tài sản đang ${OPERATIONAL_STATUS_META[status].label}.`,
        };
      }
      if (!isUnlocked) return { visible: true, allowed: false, reason: lockMsg };
      return { visible: true, allowed: true };
    }

    case 'ADJUST': {
      const visible = role === 'ASSET_MANAGER';
      if (!visible) return { visible: false, allowed: false };
      if (status === 'DISPOSED') {
        return { visible: true, allowed: false, reason: 'Tài sản đã thanh lý vĩnh viễn.' };
      }
      if (!isUnlocked) return { visible: true, allowed: false, reason: lockMsg };
      return { visible: true, allowed: true };
    }

    case 'DISPOSE': {
      const visible = role === 'DEPT_MANAGER' || role === 'ASSET_MANAGER';
      if (!visible) return { visible: false, allowed: false };
      if (status === 'DISPOSED') {
        return { visible: true, allowed: false, reason: 'Tài sản đã được thanh lý trước đó.' };
      }
      if (!isUnlocked) return { visible: true, allowed: false, reason: lockMsg };
      return { visible: true, allowed: true };
    }

    case 'REPORT_LOST': {
      const visible = role === 'EMPLOYEE' || role === 'DEPT_MANAGER' || role === 'ASSET_MANAGER';
      if (!visible) return { visible: false, allowed: false };
      if (status === 'DISPOSED') {
        return { visible: true, allowed: false, reason: 'Tài sản đã thanh lý vĩnh viễn.' };
      }
      if (!isUnlocked) return { visible: true, allowed: false, reason: lockMsg };
      return { visible: true, allowed: true };
    }
  }
}
