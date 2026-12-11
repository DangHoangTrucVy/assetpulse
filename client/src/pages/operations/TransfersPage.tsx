import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ArrowRight, CheckCircle2, XCircle, AlertTriangle, PackageCheck } from 'lucide-react';
import { adminApi, assetApi, transferApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, getPopulatedId, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { TicketStatusBadge } from '../../components/common/TicketStatusBadge';
import { Modal } from '../../components/common/Modal';
import { TicketApprovalModal } from '../../components/common/TicketApprovalModal';
import type { TransferRequest } from '../../types';

const STATUS_TABS = [
  { key: '', label: 'Tất cả' },
  { key: 'PENDING_APPROVAL', label: 'Chờ duyệt 2 bước' },
  { key: 'IN_TRANSIT', label: 'Đang điều chuyển' },
  { key: 'DISPUTED', label: 'Tranh chấp' },
  { key: 'COMPLETED', label: 'Hoàn tất' },
  { key: 'REJECTED', label: 'Từ chối' },
];

export const TransfersPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedAssetId = searchParams.get('asset_id') || '';

  const [statusTab, setStatusTab] = useState('');
  const [createOpen, setCreateOpen] = useState(Boolean(preselectedAssetId));
  const [rejectModal, setRejectModal] = useState<TransferRequest | null>(null);
  const [disputeModal, setDisputeModal] = useState<TransferRequest | null>(null);
  const [disputeNote, setDisputeNote] = useState('');

  const [form, setForm] = useState({
    asset_id: preselectedAssetId,
    to_department_id: '',
    to_assignee_id: '',
    effective_date: new Date().toISOString().slice(0, 10),
    reason: '',
  });

  const canCreate = user?.role === 'DEPT_MANAGER' || user?.role === 'ASSET_MANAGER';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['transfers', statusTab],
    queryFn: () => transferApi.list({ status: statusTab || undefined, limit: 50 }),
  });

  const { data: assetsRes } = useQuery({
    queryKey: ['assets-transferable'],
    queryFn: () => assetApi.list({ lock_state: 'UNLOCKED', limit: 100 }),
    enabled: canCreate,
  });

  const { data: departmentsRes } = useQuery({
    queryKey: ['departments'],
    queryFn: () => adminApi.listDepartments(),
  });

  const { data: usersRes } = useQuery({
    queryKey: ['users'],
    queryFn: () => adminApi.listUsers(),
    enabled: user?.role !== 'EMPLOYEE',
  });

  const transferableAssets = (assetsRes?.data || []).filter(
    (a) => a.operational_status === 'IN_USE' || a.operational_status === 'AVAILABLE'
  );
  const tickets = listRes?.data || [];

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['transfers'] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['assets-transferable'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      transferApi.create({
        asset_id: form.asset_id,
        to_department_id: form.to_department_id,
        to_assignee_id: form.to_assignee_id || null,
        effective_date: form.effective_date,
        reason: form.reason,
      }),
    onSuccess: (r) => {
      toast.success('Lập phiếu điều chuyển thành công', r.message);
      refreshAll();
      setCreateOpen(false);
      setForm({ asset_id: '', to_department_id: '', to_assignee_id: '', effective_date: new Date().toISOString().slice(0, 10), reason: '' });
    },
    onError: (e) => toast.error('Không thể lập phiếu điều chuyển', extractApiError(e)),
  });

  const approveSourceMutation = useMutation({
    mutationFn: (id: string) => transferApi.approveSource(id),
    onSuccess: (r) => {
      toast.success('Đã duyệt chuyển đi (Bước 1/2)', r.message);
      refreshAll();
    },
    onError: (e) => toast.error('Duyệt bước 1 thất bại', extractApiError(e)),
  });

  const approveTargetMutation = useMutation({
    mutationFn: (id: string) => transferApi.approveTarget(id),
    onSuccess: (r) => {
      toast.success('Đã duyệt tiếp nhận (Bước 2/2)', r.message);
      refreshAll();
    },
    onError: (e) => toast.error('Duyệt bước 2 thất bại', extractApiError(e)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reject_reason }: { id: string; reject_reason: string }) => transferApi.reject(id, reject_reason),
    onSuccess: (r) => {
      toast.success('Đã từ chối phiếu điều chuyển', r.message);
      refreshAll();
      setRejectModal(null);
    },
    onError: (e) => toast.error('Từ chối thất bại', extractApiError(e)),
  });

  const confirmReceiptMutation = useMutation({
    mutationFn: (id: string) => transferApi.confirmReceipt(id),
    onSuccess: (r) => {
      toast.success('Hoàn tất điều chuyển tài sản!', r.message);
      refreshAll();
    },
    onError: (e) => toast.error('Xác nhận nhận thất bại', extractApiError(e)),
  });

  const disputeMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => transferApi.dispute(id, note),
    onSuccess: (r) => {
      toast.warning('Đã ghi nhận tranh chấp', r.message);
      refreshAll();
      setDisputeModal(null);
      setDisputeNote('');
    },
    onError: (e) => toast.error('Gửi tranh chấp thất bại', extractApiError(e)),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Điều chuyển nội bộ tài sản"
        subtitle="Quy trình 4 bước: Tạo phiếu → Duyệt phòng nguồn → Duyệt phòng đích → Xác nhận nhận hoặc báo sai lệch"
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" />
              Lập phiếu điều chuyển
            </button>
          )
        }
      />

      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 pb-3">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setStatusTab(t.key)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              statusTab === t.key
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingSpinner />
      ) : tickets.length === 0 ? (
        <EmptyState title="Chưa có phiếu điều chuyển nào" />
      ) : (
        <div className="space-y-3">
          {tickets.map((t) => {
            const assetObj = typeof t.asset_id === 'object' ? t.asset_id : null;
            const fromDone = Boolean(t.approvals?.from_manager?.by);
            const toDone = Boolean(t.approvals?.to_manager?.by);
            const fromDeptId = getPopulatedId(t.from_department_id);
            const toDeptId = getPopulatedId(t.to_department_id);
            const toAssigneeId = getPopulatedId(t.to_assignee_id);

            const canApproveSource =
              t.status === 'PENDING_APPROVAL' &&
              !fromDone &&
              (user?.role === 'ASSET_MANAGER' || (user?.role === 'DEPT_MANAGER' && user.department?._id === fromDeptId));

            const canApproveTarget =
              t.status === 'PENDING_APPROVAL' &&
              fromDone &&
              !toDone &&
              (user?.role === 'ASSET_MANAGER' || (user?.role === 'DEPT_MANAGER' && user.department?._id === toDeptId));

            const canReject =
              (t.status === 'PENDING_APPROVAL' || t.status === 'IN_TRANSIT') &&
              (user?.role === 'ASSET_MANAGER' || user?.role === 'DEPT_MANAGER');

            const canReceive =
              t.status === 'IN_TRANSIT' &&
              (toAssigneeId
                ? toAssigneeId === user?.id
                : user?.role === 'ASSET_MANAGER' || (user?.role === 'DEPT_MANAGER' && user.department?._id === toDeptId));

            return (
              <div key={t._id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-md">
                        {t.transfer_code}
                      </span>
                      <TicketStatusBadge status={t.status} />
                      <span className="text-xs text-slate-400">Hiệu lực: {formatDate(t.effective_date)}</span>
                    </div>
                    <p className="text-sm font-bold text-slate-900 mt-1.5">
                      {assetObj ? `${assetObj.asset_code} — ${assetObj.name}` : 'Tài sản'}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">Lý do: {t.reason}</p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {canApproveSource && (
                      <button
                        type="button"
                        onClick={() => approveSourceMutation.mutate(t._id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Duyệt nguồn (1/2)
                      </button>
                    )}
                    {canApproveTarget && (
                      <button
                        type="button"
                        onClick={() => approveTargetMutation.mutate(t._id)}
                        className="inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Duyệt đích (2/2)
                      </button>
                    )}
                    {canReceive && (
                      <>
                        <button
                          type="button"
                          onClick={() => confirmReceiptMutation.mutate(t._id)}
                          className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                        >
                          <PackageCheck className="w-3.5 h-3.5" />
                          Xác nhận nhận
                        </button>
                        <button
                          type="button"
                          onClick={() => setDisputeModal(t)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          Báo sai lệch / Hư hỏng
                        </button>
                      </>
                    )}
                    {canReject && (
                      <button
                        type="button"
                        onClick={() => setRejectModal(t)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Từ chối
                      </button>
                    )}
                  </div>
                </div>

                {/* Route & 4-Step Visual Stepper */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center rounded-xl bg-slate-50 border border-slate-100 p-3.5">
                  <div className="lg:col-span-5 flex items-center gap-3 text-xs">
                    <div className="flex-1">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Nguồn chuyển đi</p>
                      <p className="font-semibold text-slate-800">{getPopulatedName(t.from_department_id)}</p>
                      <p className="text-slate-500">{getPopulatedName(t.from_assignee_id, 'Kho phòng')}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-indigo-500 shrink-0" />
                    <div className="flex-1">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Đích tiếp nhận</p>
                      <p className="font-semibold text-slate-800">{getPopulatedName(t.to_department_id)}</p>
                      <p className="text-slate-500">{getPopulatedName(t.to_assignee_id, 'Về kho phòng (sẵn sàng)')}</p>
                    </div>
                  </div>

                  <div className="lg:col-span-7 grid grid-cols-4 gap-2">
                    {[
                      { label: '1. Tạo phiếu', done: true },
                      { label: '2. Duyệt nguồn', done: fromDone },
                      { label: '3. Duyệt đích', done: toDone },
                      { label: '4. Đã nhận', done: t.status === 'COMPLETED' },
                    ].map((s, idx) => (
                      <div
                        key={idx}
                        className={`rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-semibold ${
                          s.done
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-white text-slate-400'
                        }`}
                      >
                        {s.label}
                      </div>
                    ))}
                  </div>
                </div>

                {t.dispute_note && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs text-rose-800">
                    <strong>Biên bản tranh chấp:</strong> {t.dispute_note}
                  </div>
                )}
                {t.reject_reason && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700">
                    <strong>Lý do từ chối:</strong> {t.reject_reason}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Transfer Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Lập phiếu điều chuyển nội bộ"
        subtitle="Chỉ áp dụng cho tài sản đang sử dụng hoặc sẵn sàng và không bị khóa."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tài sản cần điều chuyển *</label>
            <select
              required
              value={form.asset_id}
              onChange={(e) => setForm({ ...form, asset_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Chọn tài sản tự do --</option>
              {transferableAssets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.asset_code} — {a.name} ({getPopulatedName(a.department_id)})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phòng ban đích *</label>
              <select
                required
                value={form.to_department_id}
                onChange={(e) => setForm({ ...form, to_department_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="">-- Chọn phòng đích --</option>
                {(departmentsRes?.data || []).map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Người nhận mới (để trống nếu chuyển về kho)
              </label>
              <select
                value={form.to_assignee_id}
                onChange={(e) => setForm({ ...form, to_assignee_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="">-- Về kho phòng (sẵn sàng cấp phát) --</option>
                {(usersRes?.data || [])
                  .filter((u) => u.is_active !== false)
                  .map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.employee_code} — {u.full_name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ngày hiệu lực *</label>
            <input
              type="date"
              required
              value={form.effective_date}
              onChange={(e) => setForm({ ...form, effective_date: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lý do điều chuyển *</label>
            <textarea
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="VD: Luân chuyển thiết bị sang phòng HCNS hỗ trợ tuyển dụng"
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
              {createMutation.isPending ? 'Đang tạo...' : 'Tạo phiếu điều chuyển'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Reject Modal */}
      {rejectModal && (
        <TicketApprovalModal
          open={Boolean(rejectModal)}
          mode="REJECT"
          ticketCode={rejectModal.transfer_code}
          ticketTitle="phiếu điều chuyển"
          loading={rejectMutation.isPending}
          onClose={() => setRejectModal(null)}
          onConfirm={(p) => rejectMutation.mutate({ id: rejectModal._id, reject_reason: p.reject_reason || '' })}
        />
      )}

      {/* Dispute Modal */}
      <Modal
        open={Boolean(disputeModal)}
        onClose={() => setDisputeModal(null)}
        title="Báo sai lệch / Hư hỏng khi nhận điều chuyển"
        subtitle={disputeModal ? `Mã phiếu: ${disputeModal.transfer_code}` : ''}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!disputeModal || !disputeNote.trim()) return;
            disputeMutation.mutate({ id: disputeModal._id, note: disputeNote.trim() });
          }}
          className="space-y-4"
        >
          <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3">
            Tài sản sẽ tiếp tục giữ trạng thái khóa giao dịch để Quản lý tài sản đối soát xử lý tranh chấp.
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Biên bản bất thường / hư hỏng *</label>
            <textarea
              required
              rows={3}
              value={disputeNote}
              onChange={(e) => setDisputeNote(e.target.value)}
              placeholder="Mô tả chi tiết tình trạng sai lệch hoặc hư hỏng lúc nhận..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDisputeModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={disputeMutation.isPending}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              {disputeMutation.isPending ? 'Đang gửi...' : 'Ghi nhận tranh chấp'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
