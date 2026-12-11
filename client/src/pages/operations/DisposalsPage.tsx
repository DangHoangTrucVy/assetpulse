import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle2, XCircle } from 'lucide-react';
import { assetApi, lifecycleApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, formatVND, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { TicketStatusBadge } from '../../components/common/TicketStatusBadge';
import { Modal } from '../../components/common/Modal';
import { TicketApprovalModal } from '../../components/common/TicketApprovalModal';
import type { DisposalRequest } from '../../types';

const REASON_LABELS: Record<string, string> = {
  END_OF_LIFE: 'Hết niên hạn sử dụng',
  BEYOND_REPAIR: 'Hỏng nặng không thể sửa',
  LOST_VERIFIED: 'Xác nhận thất lạc',
  OBSOLETE: 'Lạc hậu công nghệ',
};

export const DisposalsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedAssetId = searchParams.get('asset_id') || '';

  const [createOpen, setCreateOpen] = useState(Boolean(preselectedAssetId));
  const [approvalModal, setApprovalModal] = useState<{ ticket: DisposalRequest; mode: 'APPROVE' | 'REJECT' } | null>(
    null
  );

  const [form, setForm] = useState<{
    asset_id: string;
    disposal_reason: 'END_OF_LIFE' | 'BEYOND_REPAIR' | 'LOST_VERIFIED' | 'OBSOLETE';
    disposal_proceeds: number;
    disposal_date: string;
    notes: string;
  }>({
    asset_id: preselectedAssetId,
    disposal_reason: 'END_OF_LIFE',
    disposal_proceeds: 0,
    disposal_date: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  const canCreate = user?.role === 'DEPT_MANAGER' || user?.role === 'ASSET_MANAGER';
  const canApprove = user?.role === 'SYSTEM_ADMIN';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['disposals'],
    queryFn: () => lifecycleApi.listDisposals(),
  });

  const { data: assetsRes } = useQuery({
    queryKey: ['assets-disposable'],
    queryFn: () => assetApi.list({ lock_state: 'UNLOCKED', limit: 100 }),
    enabled: canCreate,
  });

  const disposableAssets = (assetsRes?.data || []).filter((a) => a.operational_status !== 'DISPOSED');

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['disposals'] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['assets-disposable'] });
  };

  const createMutation = useMutation({
    mutationFn: () => lifecycleApi.createDisposal({ ...form, disposal_proceeds: Number(form.disposal_proceeds) }),
    onSuccess: (r) => {
      toast.success('Đã lập đề xuất thanh lý', r.message);
      refreshAll();
      setCreateOpen(false);
    },
    onError: (e) => toast.error('Lập đề xuất thất bại', extractApiError(e)),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => lifecycleApi.approveDisposal(id),
    onSuccess: (r) => {
      toast.success('Đã duyệt thanh lý vĩnh viễn', r.message);
      refreshAll();
      setApprovalModal(null);
    },
    onError: (e) => toast.error('Phê duyệt thất bại', extractApiError(e)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reject_reason }: { id: string; reject_reason: string }) =>
      lifecycleApi.rejectDisposal(id, reject_reason),
    onSuccess: (r) => {
      toast.success('Đã từ chối phiếu thanh lý', r.message);
      refreshAll();
      setApprovalModal(null);
    },
    onError: (e) => toast.error('Từ chối thất bại', extractApiError(e)),
  });

  const tickets = listRes?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thanh lý tài sản"
        subtitle="Khi Quản trị hệ thống phê duyệt, tài sản sẽ chuyển sang trạng thái đã thanh lý vĩnh viễn và ngừng trích khấu hao"
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              <Plus className="w-4 h-4" />
              Đề xuất thanh lý
            </button>
          )
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : tickets.length === 0 ? (
        <EmptyState title="Chưa có phiếu đề xuất thanh lý nào" />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Mã phiếu</th>
                  <th className="px-4 py-3.5">Tài sản</th>
                  <th className="px-4 py-3.5">Lý do & Ngày thanh lý</th>
                  <th className="px-4 py-3.5 text-right">Giá trị còn lại / Tiền thu hồi</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Phê duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => {
                  const assetObj = typeof t.asset_id === 'object' ? t.asset_id : null;
                  return (
                    <tr key={t._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-bold text-rose-600">{t.disposal_code}</p>
                        <p className="text-[11px] text-slate-400">Lập bởi: {getPopulatedName(t.created_by)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-semibold text-slate-800">{assetObj?.asset_code || '—'}</p>
                        <p className="text-xs text-slate-600">{assetObj?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-slate-800">
                          {REASON_LABELS[t.disposal_reason] || t.disposal_reason}
                        </p>
                        <p className="text-[11px] text-slate-500">Ngày: {formatDate(t.disposal_date)}</p>
                        {t.notes && <p className="text-[11px] text-slate-500 mt-0.5">{t.notes}</p>}
                        {t.reject_reason && <p className="text-[11px] text-rose-600 mt-0.5">Từ chối: {t.reject_reason}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        <p className="text-slate-600">Còn lại: {formatVND(t.nbv_at_disposal)}</p>
                        <p className="font-bold text-emerald-700">Thu: {formatVND(t.disposal_proceeds)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <TicketStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {canApprove && t.status === 'PENDING_APPROVAL' && (
                          <div className="inline-flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setApprovalModal({ ticket: t, mode: 'APPROVE' })}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Duyệt
                            </button>
                            <button
                              type="button"
                              onClick={() => setApprovalModal({ ticket: t, mode: 'REJECT' })}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Từ chối
                            </button>
                          </div>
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

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Đề xuất thanh lý tài sản"
        subtitle="Tài sản sẽ được tạm khóa chờ Quản trị hệ thống phê duyệt cuối."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tài sản đề xuất thanh lý *</label>
            <select
              required
              value={form.asset_id}
              onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Chọn tài sản chưa thanh lý --</option>
              {disposableAssets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.asset_code} — {a.name} (Còn lại: {formatVND(a.financials.current_nbv)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lý do thanh lý *</label>
              <select
                value={form.disposal_reason}
                onChange={(e) =>
                  setForm({ ...form, disposal_reason: e.target.value as typeof form.disposal_reason })
                }
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                {Object.entries(REASON_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ngày thanh lý dự kiến *</label>
              <input
                type="date"
                required
                value={form.disposal_date}
                onChange={(e) => setForm({ ...form, disposal_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Số tiền thu hồi dự kiến (VNĐ)</label>
            <input
              type="number"
              min={0}
              value={form.disposal_proceeds}
              onChange={(e) => setForm({ ...form, disposal_proceeds: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ghi chú biên bản</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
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
              {createMutation.isPending ? 'Đang gửi...' : 'Gửi đề xuất thanh lý'}
            </button>
          </div>
        </form>
      </Modal>

      {approvalModal && (
        <TicketApprovalModal
          open={Boolean(approvalModal)}
          mode={approvalModal.mode}
          ticketCode={approvalModal.ticket.disposal_code}
          ticketTitle="phiếu thanh lý tài sản"
          loading={approveMutation.isPending || rejectMutation.isPending}
          onClose={() => setApprovalModal(null)}
          onConfirm={(p) => {
            if (approvalModal.mode === 'APPROVE') approveMutation.mutate(approvalModal.ticket._id);
            else rejectMutation.mutate({ id: approvalModal.ticket._id, reject_reason: p.reject_reason || '' });
          }}
        />
      )}
    </div>
  );
};
