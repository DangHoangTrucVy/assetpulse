import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Laptop, Send, Wrench, RotateCcw, AlertOctagon, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { assetApi, allocationApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { formatVND, getPopulatedName, resolveImageUrl } from '../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../components/common/PageHeader';
import { OperationalStatusBadge } from '../components/common/OperationalStatusBadge';
import { LockStateBadge } from '../components/common/LockStateBadge';
import { TicketStatusBadge } from '../components/common/TicketStatusBadge';

export const MyAssetsPage: React.FC = () => {
  const { user } = useAuth();

  const assetsQuery = useQuery({
    queryKey: ['my-assets'],
    queryFn: () => assetApi.list({ limit: 100 }),
  });

  const allocationsQuery = useQuery({
    queryKey: ['my-allocations'],
    queryFn: () => allocationApi.list({ limit: 20 }),
  });

  if (assetsQuery.isLoading) return <LoadingSpinner />;

  // Filter strictly to assets assigned to current user (in case DEPT_MANAGER or ASSET_MANAGER visits /my-assets)
  const myAssets = (assetsQuery.data?.data || []).filter((a) => {
    const assigneeId = typeof a.assignee_id === 'object' ? a.assignee_id?._id : a.assignee_id;
    return assigneeId === user?.id;
  });

  const pendingReceipts = (allocationsQuery.data?.data || []).filter((alc) => {
    const assigneeId = typeof alc.assignee_id === 'object' ? alc.assignee_id?._id : alc.assignee_id;
    return assigneeId === user?.id && alc.status === 'PENDING_RECEIPT';
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tài sản cá nhân đang quản lý"
        subtitle={`Danh sách thiết bị hiện đang bàn giao cho ${user?.full_name} (${user?.employee_code})`}
        actions={
          <Link
            to="/operations/allocations"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Send className="w-4 h-4" />
            Gửi yêu cầu cấp phát mới
          </Link>
        }
      />

      {/* Pending receipt banner */}
      {pendingReceipts.length > 0 && (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/80 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />
              <div>
                <p className="text-sm font-bold text-indigo-950">
                  Bạn có {pendingReceipts.length} phiếu cấp phát đang chờ xác nhận nhận bàn giao!
                </p>
                <p className="text-xs text-indigo-700 mt-0.5">
                  Vui lòng kiểm tra ngoại quan thiết bị và xác nhận trên màn hình Cấp phát để kích hoạt sử dụng.
                </p>
              </div>
            </div>
            <Link
              to="/operations/allocations"
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Xác nhận ngay
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {pendingReceipts.map((r) => (
              <div
                key={r._id}
                className="inline-flex items-center gap-2 rounded-lg bg-white border border-indigo-100 px-3 py-1.5 text-xs"
              >
                <span className="font-mono font-semibold text-indigo-700">{r.request_code}</span>
                <span className="text-slate-600">{getPopulatedName(r.asset_id as never)}</span>
                <TicketStatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Assets Grid */}
      {myAssets.length === 0 ? (
        <EmptyState
          title="Bạn chưa được bàn giao tài sản nào"
          description="Khi quản lý phê duyệt và xuất bàn giao tài sản, thiết bị sẽ xuất hiện tại đây."
          action={
            <Link
              to="/operations/allocations"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Yêu cầu cấp phát tài sản
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {myAssets.map((asset) => {
            const isUnlocked = asset.lock_state === 'UNLOCKED';
            return (
              <div
                key={asset._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col justify-between hover:border-indigo-200 transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <Link
                        to={`/assets/${asset._id}`}
                        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 overflow-hidden"
                      >
                        {asset.image_url ? (
                          <img
                            src={resolveImageUrl(asset.image_url)}
                            alt={asset.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Laptop className="w-5 h-5" />
                        )}
                      </Link>
                      <div className="min-w-0">
                        <p className="font-mono text-xs font-bold text-indigo-600">{asset.asset_code}</p>
                        <Link
                          to={`/assets/${asset._id}`}
                          className="text-sm font-bold text-slate-900 hover:text-indigo-600 line-clamp-1"
                        >
                          {asset.name}
                        </Link>
                      </div>
                    </div>
                    <Link
                      to={`/assets/${asset._id}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-indigo-600"
                      title="Xem chi tiết"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </Link>
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <OperationalStatusBadge status={asset.operational_status} />
                    <LockStateBadge lockState={asset.lock_state} lockedBy={asset.locked_by} />
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-2 text-xs border-t border-slate-100 pt-3">
                    <div>
                      <dt className="text-slate-400">Số sê-ri</dt>
                      <dd className="font-mono font-medium text-slate-700 mt-0.5">{asset.serial_number || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Danh mục</dt>
                      <dd className="font-medium text-slate-700 mt-0.5 truncate">{getPopulatedName(asset.category_id)}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Vị trí</dt>
                      <dd className="font-mono text-slate-700 mt-0.5">{asset.location_code || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-slate-400">Giá trị còn lại</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {formatVND(asset.financials?.current_nbv)}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                  <Link
                    to={`/assets/${asset._id}`}
                    className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isUnlocked
                        ? 'border-slate-200 text-slate-700 hover:bg-slate-50'
                        : 'border-slate-100 text-slate-400 bg-slate-50'
                    }`}
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    Báo hỏng
                  </Link>
                  <Link
                    to={`/assets/${asset._id}`}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Trả TS
                  </Link>
                  <Link
                    to={`/assets/${asset._id}`}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    title="Báo mất tài sản"
                  >
                    <AlertOctagon className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
