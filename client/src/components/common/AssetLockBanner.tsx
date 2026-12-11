import React from 'react';
import { Link } from 'react-router-dom';
import { Ban, ShieldAlert, ArrowUpRight } from 'lucide-react';
import { LOCK_STATE_META, getLockReferenceLink } from '../../constants/enums';
import type { Asset } from '../../types';

interface Props {
  asset: Asset;
}

export const AssetLockBanner: React.FC<Props> = ({ asset }) => {
  if (asset.operational_status === 'DISPOSED') {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3.5 text-rose-900">
        <Ban className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <div className="flex-1 text-sm">
          <p className="font-semibold">Tài sản đã thanh lý vĩnh viễn</p>
          <p className="text-rose-700/90 mt-0.5 text-xs leading-relaxed">
            Mọi thao tác cấp phát, điều chuyển, bảo trì, điều chỉnh giá, kiểm kê và trích khấu hao cho tài sản này đều đã bị khóa vĩnh viễn.
          </p>
        </div>
      </div>
    );
  }

  if (asset.lock_state !== 'UNLOCKED') {
    const linkTo = getLockReferenceLink(asset.locked_by?.type, asset.locked_by?.id, asset.locked_by?.code);
    const lockLabel = LOCK_STATE_META[asset.lock_state]?.label || 'Đang khóa giao dịch';
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3.5 text-amber-950">
        <div className="flex items-start gap-3 min-w-0">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold">Tài sản đang bị khóa giao dịch ({lockLabel})</p>
            <p className="text-amber-800 mt-0.5 text-xs leading-relaxed">
              Chứng từ đang giữ khóa:{' '}
              <span className="font-mono font-semibold">{asset.locked_by?.code || 'Chưa xác định'}</span>. Vui lòng hoàn tất hoặc hủy chứng từ này trước khi khởi tạo giao dịch mới.
            </p>
          </div>
        </div>
        <Link
          to={linkTo}
          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors shrink-0"
        >
          Xem phiếu đang khóa
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return null;
};
