import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Gavel } from 'lucide-react';
import { assetApi, lifecycleApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { TicketStatusBadge } from '../../components/common/TicketStatusBadge';
import { Modal } from '../../components/common/Modal';
import type { LostReport } from '../../types';

export const LostReportsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [resolveTicket, setResolveTicket] = useState<LostReport | null>(null);

  const [form, setForm] = useState({
    asset_id: '',
    incident_date: new Date().toISOString().slice(0, 10),
    incident_location: '',
    description: '',
  });

  const [resolveForm, setResolveForm] = useState<{
    resolution_status: 'FOUND_RESOLVED' | 'CONFIRMED_LOST';
    restored_status: 'IN_USE' | 'AVAILABLE' | 'UNDER_MAINTENANCE';
    compensation_note: string;
  }>({
    resolution_status: 'FOUND_RESOLVED',
    restored_status: 'IN_USE',
    compensation_note: '',
  });

  const canResolve = user?.role === 'ASSET_MANAGER' || user?.role === 'SYSTEM_ADMIN';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['lost-reports'],
    queryFn: () => lifecycleApi.listLostReports(),
  });

  const { data: assetsRes } = useQuery({
    queryKey: ['assets-report-lost'],
    queryFn: () => assetApi.list({ lock_state: 'UNLOCKED', limit: 100 }),
  });

  const eligibleAssets = (assetsRes?.data || []).filter((a) => a.operational_status !== 'DISPOSED');

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['lost-reports'] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
  };

  const createMutation = useMutation({
    mutationFn: () => lifecycleApi.createLostReport(form),
    onSuccess: (r) => {
      toast.warning('Đã lập biên bản báo mất', r.message);
      refreshAll();
      setCreateOpen(false);
      setForm({ asset_id: '', incident_date: new Date().toISOString().slice(0, 10), incident_location: '', description: '' });
    },
    onError: (e) => toast.error('Không thể lập biên bản', extractApiError(e)),
  });

  const resolveMutation = useMutation({
    mutationFn: () => lifecycleApi.resolveLostReport(resolveTicket!._id, resolveForm),
    onSuccess: (r) => {
      toast.success('Đã chốt đối soát hồ sơ mất tài sản', r.message);
      refreshAll();
      setResolveTicket(null);
    },
    onError: (e) => toast.error('Chốt đối soát thất bại', extractApiError(e)),
  });

  const tickets = listRes?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Biên bản báo mất tài sản"
        subtitle="Khi lập biên bản báo mất, tài sản được tạm khóa để điều tra → Tìm thấy (khôi phục trạng thái) hoặc Xác nhận mất"
        actions={
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
          >
            <Plus className="w-4 h-4" />
            Lập biên bản báo mất
          </button>
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : tickets.length === 0 ? (
        <EmptyState title="Chưa có biên bản báo mất nào" />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Mã biên bản</th>
                  <th className="px-4 py-3.5">Tài sản</th>
                  <th className="px-4 py-3.5">Thời gian & Địa điểm</th>
                  <th className="px-4 py-3.5">Diễn biến & Kết luận</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Đối soát</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => {
                  const assetObj = typeof t.asset_id === 'object' ? t.asset_id : null;
                  return (
                    <tr key={t._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-bold text-orange-700">{t.lost_code}</p>
                        <p className="text-[11px] text-slate-400">Báo bởi: {getPopulatedName(t.reported_by)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-semibold text-slate-800">{assetObj?.asset_code || '—'}</p>
                        <p className="text-xs text-slate-600">{assetObj?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="font-semibold text-slate-800">{formatDate(t.incident_date)}</p>
                        <p className="text-slate-500">{t.incident_location}</p>
                      </td>
                      <td className="px-4 py-3.5 max-w-sm">
                        <p className="text-xs text-slate-700">{t.description}</p>
                        {t.compensation_note && (
                          <p className="text-[11px] text-indigo-700 mt-1">Kết luận: {t.compensation_note}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <TicketStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {canResolve && t.status === 'INVESTIGATING' && (
                          <button
                            type="button"
                            onClick={() => setResolveTicket(t)}
                            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <Gavel className="w-3.5 h-3.5" />
                            Chốt xử lý
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Lost Report Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Lập biên bản báo mất tài sản"
        subtitle="Tài sản sẽ bị tạm khóa ngay lập tức và chuyển sang trạng thái đang điều tra."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tài sản thất lạc *</label>
            <select
              required
              value={form.asset_id}
              onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Chọn tài sản --</option>
              {eligibleAssets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.asset_code} — {a.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ngày phát hiện *</label>
              <input
                type="date"
                required
                value={form.incident_date}
                onChange={(e) => setForm({ ...form, incident_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Địa điểm xảy ra *</label>
              <input
                type="text"
                required
                value={form.incident_location}
                onChange={(e) => setForm({ ...form, incident_location: e.target.value })}
                placeholder="VD: Phòng họp B2"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Diễn biến sự việc *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setCreateOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              {createMutation.isPending ? 'Đang gửi...' : 'Lập biên bản'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Resolve Lost Report Modal */}
      <Modal
        open={Boolean(resolveTicket)}
        onClose={() => setResolveTicket(null)}
        title="Chốt Đối soát Biên bản Báo mất"
        subtitle={resolveTicket ? `Mã biên bản: ${resolveTicket.lost_code}` : ''}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            resolveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kết quả điều tra *</label>
            <select
              value={resolveForm.resolution_status}
              onChange={(e) =>
                setResolveForm({
                  ...resolveForm,
                  resolution_status: e.target.value as 'FOUND_RESOLVED' | 'CONFIRMED_LOST',
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="FOUND_RESOLVED">Đã tìm thấy tài sản</option>
              <option value="CONFIRMED_LOST">Xác nhận mất vĩnh viễn → Thanh lý tài sản</option>
            </select>
          </div>

          {resolveForm.resolution_status === 'FOUND_RESOLVED' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Khôi phục trạng thái vận hành</label>
              <select
                value={resolveForm.restored_status}
                onChange={(e) =>
                  setResolveForm({
                    ...resolveForm,
                    restored_status: e.target.value as 'IN_USE' | 'AVAILABLE' | 'UNDER_MAINTENANCE',
                  })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="IN_USE">Đang sử dụng</option>
                <option value="AVAILABLE">Đưa về kho sẵn sàng</option>
                <option value="UNDER_MAINTENANCE">Chuyển sang bảo trì</option>
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ghi chú đối soát / Đền bù</label>
            <textarea
              rows={3}
              value={resolveForm.compensation_note}
              onChange={(e) => setResolveForm({ ...resolveForm, compensation_note: e.target.value })}
              placeholder="Ghi nhận biên bản bồi thường hoặc địa điểm tìm lại được tài sản..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setResolveTicket(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={resolveMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {resolveMutation.isPending ? 'Đang chốt...' : 'Xác nhận chốt xử lý'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
