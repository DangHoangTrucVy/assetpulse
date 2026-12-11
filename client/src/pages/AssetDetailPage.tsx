import React, { useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Send,
  ArrowLeftRight,
  RotateCcw,
  Wrench,
  SlidersHorizontal,
  Trash2,
  AlertOctagon,
  FileText,
  Calculator,
  History,
  Info,
  Camera,
  ImageIcon,
} from 'lucide-react';
import { assetApi, maintenanceApi, lifecycleApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { canPerformAssetAction, type AssetActionType } from '../constants/enums';
import { extractApiError, formatDate, formatVND, getPopulatedName, resolveImageUrl } from '../utils/format';
import { LoadingSpinner } from '../components/common/PageHeader';
import { OperationalStatusBadge } from '../components/common/OperationalStatusBadge';
import { LockStateBadge } from '../components/common/LockStateBadge';
import { AssetLockBanner } from '../components/common/AssetLockBanner';
import { AuditTimeline } from '../components/common/AuditTimeline';
import { AssetImageUploader } from '../components/common/AssetImageUploader';
import { Modal } from '../components/common/Modal';

type TabKey = 'profile' | 'depreciation' | 'tickets' | 'audit';

export const AssetDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<TabKey>('profile');
  const [quickModal, setQuickModal] = useState<'RETURN' | 'REPORT_INCIDENT' | 'REPORT_LOST' | 'IMAGE' | null>(null);
  const [imageDraft, setImageDraft] = useState('');
  const [reason, setReason] = useState('');
  const [incidentLocation, setIncidentLocation] = useState('');
  const [incidentDate, setIncidentDate] = useState(new Date().toISOString().slice(0, 10));

  const { data: res, isLoading, error } = useQuery({
    queryKey: ['asset', id],
    queryFn: () => assetApi.getById(id!),
    enabled: Boolean(id),
  });

  const returnMutation = useMutation({
    mutationFn: () => maintenanceApi.createReturn({ asset_id: id!, reason }),
    onSuccess: (r) => {
      toast.success('Đã tạo phiếu thu hồi', r.message);
      queryClient.invalidateQueries({ queryKey: ['asset', id] });
      setQuickModal(null);
      setReason('');
    },
    onError: (e) => toast.error('Không thể tạo phiếu thu hồi', extractApiError(e)),
  });

  const incidentMutation = useMutation({
    mutationFn: () => maintenanceApi.reportIncident({ asset_id: id!, issue_description: reason }),
    onSuccess: (r) => {
      toast.success('Đã gửi báo hỏng', r.message);
      queryClient.invalidateQueries({ queryKey: ['asset', id] });
      setQuickModal(null);
      setReason('');
    },
    onError: (e) => toast.error('Không thể gửi báo hỏng', extractApiError(e)),
  });

  const lostMutation = useMutation({
    mutationFn: () =>
      lifecycleApi.createLostReport({
        asset_id: id!,
        incident_date: incidentDate,
        incident_location: incidentLocation,
        description: reason,
      }),
    onSuccess: (r) => {
      toast.success('Đã lập biên bản báo mất', r.message);
      queryClient.invalidateQueries({ queryKey: ['asset', id] });
      setQuickModal(null);
      setReason('');
      setIncidentLocation('');
    },
    onError: (e) => toast.error('Không thể lập biên bản báo mất', extractApiError(e)),
  });

  const updateImageMutation = useMutation({
    mutationFn: () => assetApi.update(id!, { image_url: imageDraft }),
    onSuccess: () => {
      toast.success('Đã cập nhật hình ảnh thiết bị');
      queryClient.invalidateQueries({ queryKey: ['asset', id] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      queryClient.invalidateQueries({ queryKey: ['my-assets'] });
      setQuickModal(null);
    },
    onError: (e) => toast.error('Không thể cập nhật ảnh', extractApiError(e)),
  });

  if (isLoading) return <LoadingSpinner label="Đang tải hồ sơ tài sản..." />;
  const asset = res?.data;
  if (error || !asset) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Không tìm thấy tài sản hoặc bạn không có quyền truy cập.
      </div>
    );
  }

  const fin = asset.financials;
  const depreciableBase = Math.max(1, fin.original_cost - fin.salvage_value);
  const depPercent = Math.min(100, Math.max(0, Math.round((fin.accumulated_depreciation / depreciableBase) * 100)));

  const auditLogs = asset.audit_logs || [];
  const depLogs = auditLogs.filter((l) => l.action === 'DEPRECIATION_POSTED' || l.action === 'ASSET_ADJUSTED');
  const ticketLogs = auditLogs.filter((l) => Boolean(l.reference_type));

  const actionConfigs: Array<{
    key: AssetActionType;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    onClick: () => void;
    tone?: 'default' | 'danger';
  }> = [
    {
      key: 'ALLOCATE',
      label: 'Cấp phát',
      icon: Send,
      onClick: () => navigate(`/operations/allocations?asset_id=${asset._id}`),
    },
    {
      key: 'TRANSFER',
      label: 'Điều chuyển',
      icon: ArrowLeftRight,
      onClick: () => navigate(`/operations/transfers?asset_id=${asset._id}`),
    },
    {
      key: 'RETURN',
      label: 'Thu hồi / Trả',
      icon: RotateCcw,
      onClick: () => setQuickModal('RETURN'),
    },
    {
      key: 'REPORT_INCIDENT',
      label: 'Báo hỏng',
      icon: Wrench,
      onClick: () => setQuickModal('REPORT_INCIDENT'),
    },
    {
      key: 'ADJUST',
      label: 'Điều chỉnh giá',
      icon: SlidersHorizontal,
      onClick: () => navigate(`/accounting/adjustments?asset_id=${asset._id}`),
    },
    {
      key: 'DISPOSE',
      label: 'Thanh lý',
      icon: Trash2,
      tone: 'danger',
      onClick: () => navigate(`/operations/disposals?asset_id=${asset._id}`),
    },
    {
      key: 'REPORT_LOST',
      label: 'Báo mất',
      icon: AlertOctagon,
      tone: 'danger',
      onClick: () => setQuickModal('REPORT_LOST'),
    },
  ];

  const backPath = user?.role === 'EMPLOYEE' ? '/my-assets' : '/assets';
  const canEditImage =
    (user?.role === 'ASSET_MANAGER' || user?.role === 'SYSTEM_ADMIN') && asset.operational_status !== 'DISPOSED';

  return (
    <div className="space-y-5">
      <div>
        <Link
          to={backPath}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Quay lại danh sách
        </Link>

        {/* Top Header */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex flex-wrap sm:flex-nowrap items-start gap-4">
              <div className="relative h-24 w-28 sm:h-28 sm:w-36 shrink-0 rounded-2xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center group">
                {asset.image_url ? (
                  <img
                    src={resolveImageUrl(asset.image_url)}
                    alt={asset.name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="text-center text-slate-400">
                    <ImageIcon className="w-7 h-7 mx-auto opacity-60" />
                    <p className="text-[10px] mt-1">Chưa có ảnh</p>
                  </div>
                )}
                {canEditImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setImageDraft(asset.image_url || '');
                      setQuickModal('IMAGE');
                    }}
                    className="absolute inset-x-1.5 bottom-1.5 inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900/75 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-600 transition-colors"
                  >
                    <Camera className="w-3 h-3" />
                    {asset.image_url ? 'Đổi ảnh' : 'Thêm ảnh'}
                  </button>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-lg">
                    {asset.asset_code}
                  </span>
                  <OperationalStatusBadge status={asset.operational_status} size="md" />
                  <LockStateBadge lockState={asset.lock_state} lockedBy={asset.locked_by} />
                </div>
                <h1 className="text-2xl font-bold text-slate-900 mt-2">{asset.name}</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Danh mục: <strong className="text-slate-700">{getPopulatedName(asset.category_id)}</strong> · Số sê-ri:{' '}
                  <span className="font-mono">{asset.serial_number || 'Chưa có'}</span>
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="text-xs text-slate-500">Giá trị còn lại hiện tại</p>
              <p className="text-2xl font-extrabold text-indigo-700 font-mono tabular-nums mt-0.5">
                {formatVND(fin.current_nbv)}
              </p>
              <p className="text-xs text-slate-400 font-mono">Nguyên giá: {formatVND(fin.original_cost)}</p>
            </div>
          </div>

          <AssetLockBanner asset={asset} />

          {/* State-Driven UI Guard Action Toolbar */}
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            {actionConfigs.map((act) => {
              const guard = canPerformAssetAction(act.key, asset, user);
              if (!guard.visible) return null;
              const Icon = act.icon;
              return (
                <button
                  key={act.key}
                  type="button"
                  disabled={!guard.allowed}
                  title={guard.allowed ? act.label : guard.reason}
                  onClick={act.onClick}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                    !guard.allowed
                      ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                      : act.tone === 'danger'
                        ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700 hover:bg-indigo-50/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {act.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4 Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex overflow-x-auto border-b border-slate-100 px-4">
          {[
            { key: 'profile', label: 'Hồ sơ & Tài chính', icon: Info },
            { key: 'depreciation', label: `Khấu hao & Điều chỉnh (${depLogs.length})`, icon: Calculator },
            { key: 'tickets', label: `Chứng từ liên quan (${ticketLogs.length})`, icon: FileText },
            { key: 'audit', label: `Lịch sử biến động (${auditLogs.length})`, icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key as TabKey)}
                className={`inline-flex items-center gap-2 px-4 py-3.5 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors ${
                  active
                    ? 'border-indigo-600 text-indigo-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {tab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="text-sm font-bold text-slate-900">Thông tin vận hành & Quản lý</h3>
                <dl className="divide-y divide-slate-100 text-sm">
                  {[
                    ['Mã tài sản', <span className="font-mono font-semibold">{asset.asset_code}</span>],
                    ['Số sê-ri', <span className="font-mono">{asset.serial_number || '—'}</span>],
                    ['Phòng ban quản lý', getPopulatedName(asset.department_id)],
                    ['Vị trí lưu trữ', <span className="font-mono">{asset.location_code || '—'}</span>],
                    ['Người đang giữ', getPopulatedName(asset.assignee_id, 'Chưa bàn giao (Kho)')],
                    ['Ngày mua', formatDate(fin.purchase_date)],
                    ['Ngày bắt đầu khấu hao', formatDate(fin.depreciation_start_date)],
                    ['Ghi chú', asset.notes || 'Không có ghi chú'],
                  ].map(([label, val], idx) => (
                    <div key={idx} className="py-2.5 flex justify-between gap-4">
                      <dt className="text-slate-500 text-xs">{label}</dt>
                      <dd className="text-slate-900 text-xs font-medium text-right">{val}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Tóm tắt Khấu hao Đường thẳng</h3>
                  <span className="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                    {fin.useful_life_months} tháng
                  </span>
                </div>

                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-slate-500">Tiến độ đã khấu hao</span>
                    <span className="font-mono font-bold text-slate-800">{depPercent}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all"
                      style={{ width: `${depPercent}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-[11px] text-slate-500">Nguyên giá</p>
                    <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                      {formatVND(fin.original_cost)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-[11px] text-slate-500">Giá trị còn lại</p>
                    <p className="font-mono text-sm font-bold text-emerald-700 mt-1 tabular-nums">
                      {formatVND(fin.current_nbv)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-[11px] text-slate-500">Khấu hao lũy kế</p>
                    <p className="font-mono text-sm font-bold text-amber-700 mt-1 tabular-nums">
                      {formatVND(fin.accumulated_depreciation)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-white border border-slate-200 p-3.5">
                    <p className="text-[11px] text-slate-500">Mức trích / tháng</p>
                    <p className="font-mono text-sm font-bold text-indigo-700 mt-1 tabular-nums">
                      {formatVND(fin.monthly_depreciation)}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'depreciation' && (
            <div>
              {depLogs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-10">
                  Tài sản này chưa có kỳ khấu hao đã chốt hoặc phiếu điều chỉnh giá nào.
                </p>
              ) : (
                <AuditTimeline logs={depLogs} />
              )}
            </div>
          )}

          {tab === 'tickets' && (
            <div>
              {ticketLogs.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-10">
                  Chưa có chứng từ vận hành nào hoàn tất cho tài sản này.
                </p>
              ) : (
                <AuditTimeline logs={ticketLogs} />
              )}
            </div>
          )}

          {tab === 'audit' && <AuditTimeline logs={auditLogs} />}
        </div>
      </div>

      {/* Quick Action Modals */}
      <Modal
        open={quickModal === 'RETURN'}
        onClose={() => setQuickModal(null)}
        title="Tạo phiếu Thu hồi / Trả tài sản"
        subtitle={`${asset.asset_code} — ${asset.name}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            returnMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lý do thu hồi / trả *</label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Kết thúc dự án / Chuyển công tác / Đổi máy mới..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setQuickModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={returnMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {returnMutation.isPending ? 'Đang gửi...' : 'Gửi phiếu thu hồi'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={quickModal === 'REPORT_INCIDENT'}
        onClose={() => setQuickModal(null)}
        title="Báo hỏng thiết bị"
        subtitle={`${asset.asset_code} — ${asset.name}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            incidentMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mô tả sự cố hư hỏng *</label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="VD: Màn hình bị sọc ngang, pin phồng, không lên nguồn..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setQuickModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={incidentMutation.isPending}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              {incidentMutation.isPending ? 'Đang gửi...' : 'Gửi phiếu báo hỏng'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={quickModal === 'REPORT_LOST'}
        onClose={() => setQuickModal(null)}
        title="Lập biên bản báo mất tài sản"
        subtitle={`${asset.asset_code} — ${asset.name}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lostMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ngày phát hiện mất *</label>
              <input
                type="date"
                required
                value={incidentDate}
                onChange={(e) => setIncidentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Địa điểm xảy ra *</label>
              <input
                type="text"
                required
                value={incidentLocation}
                onChange={(e) => setIncidentLocation(e.target.value)}
                placeholder="VD: Sảnh tầng 3 / Công tác Đà Nẵng"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Diễn biến chi tiết *</label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Mô tả cụ thể hoàn cảnh thất lạc tài sản..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setQuickModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={lostMutation.isPending}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              {lostMutation.isPending ? 'Đang gửi...' : 'Lập biên bản báo mất'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={quickModal === 'IMAGE'}
        onClose={() => setQuickModal(null)}
        title="Cập nhật Hình ảnh Thiết bị"
        subtitle={`${asset.asset_code} — ${asset.name}`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateImageMutation.mutate();
          }}
          className="space-y-4"
        >
          <AssetImageUploader value={imageDraft} onChange={setImageDraft} />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setQuickModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={updateImageMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {updateImageMutation.isPending ? 'Đang lưu...' : 'Lưu hình ảnh'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
