import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle2, XCircle, ArrowRight } from 'lucide-react';
import { assetApi, lifecycleApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, formatVND, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { TicketStatusBadge } from '../../components/common/TicketStatusBadge';
import { Modal } from '../../components/common/Modal';
import { TicketApprovalModal } from '../../components/common/TicketApprovalModal';
import type { AdjustmentRequest } from '../../types';

export const AdjustmentsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedAssetId = searchParams.get('asset_id') || '';

  const [createOpen, setCreateOpen] = useState(Boolean(preselectedAssetId));
  const [approvalModal, setApprovalModal] = useState<{ ticket: AdjustmentRequest; mode: 'APPROVE' | 'REJECT' } | null>(
    null
  );

  const [form, setForm] = useState<{
    asset_id: string;
    adjustment_type: 'CAPITAL_UPGRADE' | 'PARAM_REVISION';
    original_cost: number;
    salvage_value: number;
    useful_life_months: number;
    reason: string;
  }>({
    asset_id: preselectedAssetId,
    adjustment_type: 'CAPITAL_UPGRADE',
    original_cost: 0,
    salvage_value: 0,
    useful_life_months: 36,
    reason: '',
  });

  const canCreate = user?.role === 'ASSET_MANAGER';
  const canApprove = user?.role === 'SYSTEM_ADMIN';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['adjustments'],
    queryFn: () => lifecycleApi.listAdjustments(),
  });

  const { data: assetsRes } = useQuery({
    queryKey: ['assets-adjustable'],
    queryFn: () => assetApi.list({ lock_state: 'UNLOCKED', limit: 100 }),
    enabled: canCreate,
  });

  const adjustableAssets = (assetsRes?.data || []).filter((a) => a.operational_status !== 'DISPOSED');

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['adjustments'] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
  };

  const handleAssetSelect = (aid: string) => {
    const found = adjustableAssets.find((a) => a._id === aid);
    setForm((prev) => ({
      ...prev,
      asset_id: aid,
      original_cost: found ? found.financials.original_cost : prev.original_cost,
      salvage_value: found ? found.financials.salvage_value : prev.salvage_value,
      useful_life_months: found ? found.financials.useful_life_months : prev.useful_life_months,
    }));
  };

  const createMutation = useMutation({
    mutationFn: () =>
      lifecycleApi.createAdjustment({
        ...form,
        original_cost: Number(form.original_cost),
        salvage_value: Number(form.salvage_value),
        useful_life_months: Number(form.useful_life_months),
      }),
    onSuccess: (r) => {
      toast.success('Đã lập phiếu điều chỉnh giá trị', r.message);
      refreshAll();
      setCreateOpen(false);
    },
    onError: (e) => toast.error('Không thể lập phiếu điều chỉnh', extractApiError(e)),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => lifecycleApi.approveAdjustment(id),
    onSuccess: (r) => {
      toast.success('Phê duyệt điều chỉnh thành công', r.message);
      refreshAll();
      setApprovalModal(null);
    },
    onError: (e) => toast.error('Phê duyệt thất bại', extractApiError(e)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reject_reason }: { id: string; reject_reason: string }) =>
      lifecycleApi.rejectAdjustment(id, reject_reason),
    onSuccess: (r) => {
      toast.success('Đã từ chối phiếu điều chỉnh', r.message);
      refreshAll();
      setApprovalModal(null);
    },
    onError: (e) => toast.error('Từ chối thất bại', extractApiError(e)),
  });

  const tickets = listRes?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Điều chỉnh nguyên giá & Thông số khấu hao"
        subtitle="Nâng cấp tài sản hoặc hiệu chỉnh khung khấu hao — Quản trị hệ thống phê duyệt áp dụng"
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" />
              Lập phiếu điều chỉnh
            </button>
          )
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : tickets.length === 0 ? (
        <EmptyState title="Chưa có phiếu điều chỉnh nguyên giá nào" />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => {
            const assetObj = typeof t.asset_id === 'object' ? t.asset_id : null;
            return (
              <div key={t._id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md">
                        {t.adjustment_code}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {t.adjustment_type === 'CAPITAL_UPGRADE' ? 'Nâng cấp tăng nguyên giá' : 'Hiệu chỉnh thông số KH'}
                      </span>
                      <TicketStatusBadge status={t.status} />
                      <span className="text-xs text-slate-400">{formatDate(t.created_at)}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1.5">
                      {assetObj ? `${assetObj.asset_code} — ${assetObj.name}` : 'Tài sản'}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Lập bởi {getPopulatedName(t.created_by)} · Lý do: {t.reason}
                    </p>
                  </div>

                  {canApprove && t.status === 'PENDING_APPROVAL' && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setApprovalModal({ ticket: t, mode: 'APPROVE' })}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Phê duyệt
                      </button>
                      <button
                        type="button"
                        onClick={() => setApprovalModal({ ticket: t, mode: 'REJECT' })}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Từ chối
                      </button>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center rounded-xl bg-slate-50 border border-slate-100 p-3.5 text-xs font-mono">
                  <div>
                    <p className="font-sans text-[10px] font-bold uppercase text-slate-400 mb-1">Thông số trước điều chỉnh</p>
                    <p>Nguyên giá: <strong>{formatVND(t.old_financials.original_cost)}</strong></p>
                    <p>Thu hồi: {formatVND(t.old_financials.salvage_value)} · Thời gian: {t.old_financials.useful_life_months} tháng</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-indigo-500 hidden md:block" />
                  <div>
                    <p className="font-sans text-[10px] font-bold uppercase text-indigo-500 mb-1">Thông số sau điều chỉnh</p>
                    <p className="text-indigo-900">
                      Nguyên giá: <strong>{formatVND(t.new_financials.original_cost)}</strong>
                    </p>
                    <p className="text-indigo-800">
                      Thu hồi: {formatVND(t.new_financials.salvage_value)} · Thời gian: {t.new_financials.useful_life_months} tháng
                    </p>
                  </div>
                </div>

                {t.reject_reason && (
                  <p className="text-xs text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
                    <strong>Lý do từ chối:</strong> {t.reject_reason}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Lập phiếu điều chỉnh nguyên giá / khấu hao"
        subtitle="Tài sản sẽ tạm khóa giao dịch chờ Quản trị hệ thống phê duyệt."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tài sản cần điều chỉnh *</label>
            <select
              required
              value={form.asset_id}
              onChange={(e) => handleAssetSelect(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Chọn tài sản tự do --</option>
              {adjustableAssets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.asset_code} — {a.name} (Gốc: {formatVND(a.financials.original_cost)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Loại điều chỉnh *</label>
            <select
              value={form.adjustment_type}
              onChange={(e) =>
                setForm({ ...form, adjustment_type: e.target.value as 'CAPITAL_UPGRADE' | 'PARAM_REVISION' })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="CAPITAL_UPGRADE">Nâng cấp tăng nguyên giá</option>
              <option value="PARAM_REVISION">Hiệu chỉnh thông số khấu hao</option>
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Nguyên giá mới *</label>
              <input
                type="number"
                required
                min={1}
                value={form.original_cost}
                onChange={(e) => setForm({ ...form, original_cost: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Thu hồi mới</label>
              <input
                type="number"
                min={0}
                value={form.salvage_value}
                onChange={(e) => setForm({ ...form, salvage_value: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Số tháng KH *</label>
              <input
                type="number"
                required
                min={1}
                value={form.useful_life_months}
                onChange={(e) => setForm({ ...form, useful_life_months: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lý do điều chỉnh *</label>
            <textarea
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="VD: Nâng cấp thêm RAM 32GB & SSD 2TB theo chứng từ hóa đơn số..."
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
              {createMutation.isPending ? 'Đang lập...' : 'Gửi phê duyệt'}
            </button>
          </div>
        </form>
      </Modal>

      {approvalModal && (
        <TicketApprovalModal
          open={Boolean(approvalModal)}
          mode={approvalModal.mode}
          ticketCode={approvalModal.ticket.adjustment_code}
          ticketTitle="phiếu điều chỉnh nguyên giá"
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
