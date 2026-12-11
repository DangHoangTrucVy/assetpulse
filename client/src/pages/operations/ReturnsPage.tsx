import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ClipboardCheck } from 'lucide-react';
import { assetApi, maintenanceApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { TicketStatusBadge } from '../../components/common/TicketStatusBadge';
import { Modal } from '../../components/common/Modal';
import type { ReturnRequest } from '../../types';

const OUTCOME_LABELS: Record<string, { label: string; cls: string }> = {
  GOOD_TO_STOCK: { label: 'Tốt → Đưa về kho sẵn sàng', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  NEED_REPAIR: { label: 'Cần sửa → Mở phiếu bảo trì tự động', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  BEYOND_REPAIR: { label: 'Hỏng nặng → Đề xuất thanh lý', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
};

export const ReturnsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [inspectTicket, setInspectTicket] = useState<ReturnRequest | null>(null);
  const [form, setForm] = useState({ asset_id: '', reason: '' });
  const [inspectForm, setInspectForm] = useState<{
    inspection_outcome: 'GOOD_TO_STOCK' | 'NEED_REPAIR' | 'BEYOND_REPAIR';
    inspection_note: string;
  }>({ inspection_outcome: 'GOOD_TO_STOCK', inspection_note: '' });

  const canCreate = user?.role === 'EMPLOYEE' || user?.role === 'ASSET_MANAGER';
  const canInspect = user?.role === 'ASSET_MANAGER';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['returns'],
    queryFn: () => maintenanceApi.listReturns(),
  });

  const { data: assetsRes } = useQuery({
    queryKey: ['assets-returnable'],
    queryFn: () => assetApi.list({ status: 'IN_USE', lock_state: 'UNLOCKED', limit: 100 }),
    enabled: canCreate,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['returns'] });
    queryClient.invalidateQueries({ queryKey: ['maintenances'] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['assets-returnable'] });
  };

  const createMutation = useMutation({
    mutationFn: () => maintenanceApi.createReturn(form),
    onSuccess: (r) => {
      toast.success('Tạo phiếu thu hồi thành công', r.message);
      refreshAll();
      setCreateOpen(false);
      setForm({ asset_id: '', reason: '' });
    },
    onError: (e) => toast.error('Không thể tạo phiếu thu hồi', extractApiError(e)),
  });

  const inspectMutation = useMutation({
    mutationFn: () => maintenanceApi.inspectReturn(inspectTicket!._id, inspectForm),
    onSuccess: (r) => {
      const autoMnt = r.data.auto_maintenance;
      toast.success(
        'Nghiệm thu thu hồi thành công',
        autoMnt ? `Đã tự động mở phiếu bảo trì ${autoMnt.maintenance_code}` : r.message
      );
      refreshAll();
      setInspectTicket(null);
      setInspectForm({ inspection_outcome: 'GOOD_TO_STOCK', inspection_note: '' });
    },
    onError: (e) => toast.error('Nghiệm thu thất bại', extractApiError(e)),
  });

  const tickets = listRes?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thu hồi & Nghiệm thu tài sản"
        subtitle="Thu hồi tài sản đang sử dụng và phân nhánh nghiệm thu 3 kết quả: Tốt về kho / Cần sửa chữa / Hỏng nặng"
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" />
              Lập phiếu thu hồi / trả
            </button>
          )
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : tickets.length === 0 ? (
        <EmptyState title="Chưa có phiếu thu hồi tài sản nào" />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Mã phiếu</th>
                  <th className="px-4 py-3.5">Tài sản</th>
                  <th className="px-4 py-3.5">Người trả / Lập phiếu</th>
                  <th className="px-4 py-3.5">Lý do & Nghiệm thu</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => {
                  const assetObj = typeof t.asset_id === 'object' ? t.asset_id : null;
                  const outcome = t.inspection_outcome ? OUTCOME_LABELS[t.inspection_outcome] : null;
                  return (
                    <tr key={t._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-bold text-indigo-600">{t.return_code}</p>
                        <p className="text-[11px] text-slate-400">{formatDate(t.created_at)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-semibold text-slate-800">{assetObj?.asset_code || '—'}</p>
                        <p className="text-xs text-slate-600">{assetObj?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">{getPopulatedName(t.returned_by)}</td>
                      <td className="px-4 py-3.5 max-w-sm">
                        <p className="text-xs text-slate-700">{t.reason}</p>
                        {outcome && (
                          <span className={`inline-block mt-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${outcome.cls}`}>
                            {outcome.label}
                          </span>
                        )}
                        {t.inspection_note && <p className="text-[11px] text-slate-500 mt-0.5">Ghi chú: {t.inspection_note}</p>}
                      </td>
                      <td className="px-4 py-3.5">
                        <TicketStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {canInspect && t.status === 'IN_PROGRESS' && (
                          <button
                            type="button"
                            onClick={() => setInspectTicket(t)}
                            className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                          >
                            <ClipboardCheck className="w-3.5 h-3.5" />
                            Nghiệm thu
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

      {/* Create Return Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Lập phiếu thu hồi / trả tài sản"
        subtitle="Chỉ áp dụng cho tài sản đang sử dụng và không bị khóa bởi chứng từ khác."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Chọn tài sản thu hồi *</label>
            <select
              required
              value={form.asset_id}
              onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Chọn tài sản đang sử dụng --</option>
              {(assetsRes?.data || []).map((a) => (
                <option key={a._id} value={a._id}>
                  {a.asset_code} — {a.name} ({getPopulatedName(a.assignee_id)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lý do thu hồi / bàn giao trả *</label>
            <textarea
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="VD: Nhân viên nghỉ việc / Hoàn thành dự án / Nâng cấp máy mới"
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
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {createMutation.isPending ? 'Đang gửi...' : 'Tạo phiếu thu hồi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Inspect Modal */}
      <Modal
        open={Boolean(inspectTicket)}
        onClose={() => setInspectTicket(null)}
        title="Nghiệm thu Tài sản Thu hồi"
        subtitle={inspectTicket ? `Mã phiếu: ${inspectTicket.return_code}` : ''}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            inspectMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">Kết quả nghiệm thu (3 nhánh) *</label>
            {(['GOOD_TO_STOCK', 'NEED_REPAIR', 'BEYOND_REPAIR'] as const).map((opt) => (
              <label
                key={opt}
                className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                  inspectForm.inspection_outcome === opt
                    ? 'border-indigo-500 bg-indigo-50/60'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="outcome"
                  value={opt}
                  checked={inspectForm.inspection_outcome === opt}
                  onChange={() => setInspectForm({ ...inspectForm, inspection_outcome: opt })}
                />
                <span className="text-xs font-semibold text-slate-800">{OUTCOME_LABELS[opt].label}</span>
              </label>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ghi chú tình trạng nghiệm thu</label>
            <textarea
              rows={3}
              value={inspectForm.inspection_note}
              onChange={(e) => setInspectForm({ ...inspectForm, inspection_note: e.target.value })}
              placeholder="Ghi nhận tình trạng ngoại quan, lỗi phần cứng (nếu có)..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setInspectTicket(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={inspectMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {inspectMutation.isPending ? 'Đang xử lý...' : 'Hoàn tất nghiệm thu'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
