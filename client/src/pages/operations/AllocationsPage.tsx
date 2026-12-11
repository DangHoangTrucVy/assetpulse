import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, CheckCircle2, XCircle, Truck, PackageCheck } from 'lucide-react';
import { adminApi, allocationApi, assetApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, getPopulatedId, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { TicketStatusBadge } from '../../components/common/TicketStatusBadge';
import { Modal } from '../../components/common/Modal';
import { TicketApprovalModal } from '../../components/common/TicketApprovalModal';
import type { AllocationRequest, Asset } from '../../types';

const STATUS_TABS = [
  { key: '', label: 'Tất cả' },
  { key: 'PENDING_APPROVAL', label: 'Chờ duyệt' },
  { key: 'WAITING_HANDOVER', label: 'Chờ xuất giao' },
  { key: 'PENDING_RECEIPT', label: 'Chờ xác nhận nhận' },
  { key: 'COMPLETED', label: 'Hoàn tất' },
  { key: 'REJECTED', label: 'Từ chối' },
];

export const AllocationsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedAssetId = searchParams.get('asset_id') || '';

  const [statusTab, setStatusTab] = useState('');
  const [createOpen, setCreateOpen] = useState(Boolean(preselectedAssetId));
  const [approvalModal, setApprovalModal] = useState<{ ticket: AllocationRequest; mode: 'APPROVE' | 'REJECT' } | null>(
    null
  );
  const [receiptModal, setReceiptModal] = useState<AllocationRequest | null>(null);
  const [handoverCondition, setHandoverCondition] = useState('Máy mới, nguyên vẹn, đầy đủ phụ kiện');

  const [form, setForm] = useState({
    category_id: '',
    asset_id: preselectedAssetId,
    assignee_id: '',
    target_department_id: '',
    expected_handover_date: '',
    reason: '',
  });

  const canCreate = user?.role === 'EMPLOYEE' || user?.role === 'ASSET_MANAGER';
  const canApprove = user?.role === 'DEPT_MANAGER' || user?.role === 'ASSET_MANAGER';
  const isAssetMgr = user?.role === 'ASSET_MANAGER';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['allocations', statusTab],
    queryFn: () => allocationApi.list({ status: statusTab || undefined, limit: 50 }),
  });

  const { data: categoriesRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => adminApi.listCategories(),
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

  const { data: availableAssetsRes } = useQuery({
    queryKey: ['assets-available-unlocked'],
    queryFn: () => assetApi.list({ status: 'AVAILABLE', lock_state: 'UNLOCKED', limit: 100 }),
    enabled: user?.role !== 'EMPLOYEE',
  });

  const availableAssets: Asset[] = availableAssetsRes?.data || [];
  const tickets = listRes?.data || [];

  const filteredAssetsForCreate = useMemo(() => {
    if (!form.category_id) return availableAssets;
    return availableAssets.filter((a) => getPopulatedId(a.category_id) === form.category_id);
  }, [availableAssets, form.category_id]);

  const filteredAssetsForApproval = useMemo(() => {
    if (!approvalModal) return [];
    const catId = getPopulatedId(approvalModal.ticket.category_id);
    return availableAssets.filter((a) => getPopulatedId(a.category_id) === catId);
  }, [availableAssets, approvalModal]);

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['allocations'] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['assets-available-unlocked'] });
    queryClient.invalidateQueries({ queryKey: ['my-allocations'] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      allocationApi.create({
        category_id: form.category_id,
        asset_id: isAssetMgr && form.asset_id ? form.asset_id : undefined,
        assignee_id: isAssetMgr ? form.assignee_id : undefined,
        target_department_id: isAssetMgr ? form.target_department_id : undefined,
        expected_handover_date: form.expected_handover_date || undefined,
        reason: form.reason,
      }),
    onSuccess: (r) => {
      toast.success('Tạo phiếu cấp phát thành công', r.message);
      refreshAll();
      setCreateOpen(false);
      setForm({ category_id: '', asset_id: '', assignee_id: '', target_department_id: '', expected_handover_date: '', reason: '' });
    },
    onError: (e) => toast.error('Không thể tạo phiếu cấp phát', extractApiError(e)),
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, asset_id }: { id: string; asset_id?: string }) => allocationApi.approve(id, asset_id),
    onSuccess: (r) => {
      toast.success('Đã phê duyệt phiếu cấp phát', r.message);
      refreshAll();
      setApprovalModal(null);
    },
    onError: (e) => toast.error('Phê duyệt thất bại', extractApiError(e)),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reject_reason }: { id: string; reject_reason: string }) => allocationApi.reject(id, reject_reason),
    onSuccess: (r) => {
      toast.success('Đã từ chối phiếu', r.message);
      refreshAll();
      setApprovalModal(null);
    },
    onError: (e) => toast.error('Từ chối thất bại', extractApiError(e)),
  });

  const handoverMutation = useMutation({
    mutationFn: (id: string) => allocationApi.handover(id),
    onSuccess: (r) => {
      toast.success('Đã xuất bàn giao', r.message);
      refreshAll();
    },
    onError: (e) => toast.error('Xuất bàn giao thất bại', extractApiError(e)),
  });

  const receiptMutation = useMutation({
    mutationFn: ({ id, condition }: { id: string; condition: string }) => allocationApi.confirmReceipt(id, condition),
    onSuccess: (r) => {
      toast.success('Xác nhận nhận tài sản thành công!', r.message);
      refreshAll();
      setReceiptModal(null);
    },
    onError: (e) => toast.error('Xác nhận thất bại', extractApiError(e)),
  });

  return (
    <div className="space-y-5">
      <PageHeader
        title="Cấp phát tài sản"
        subtitle="Nhân viên gửi yêu cầu theo loại tài sản hoặc Quản lý tài sản chọn đích danh thiết bị để xuất bàn giao"
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" />
              {user?.role === 'EMPLOYEE' ? 'Gửi yêu cầu cấp phát' : 'Tạo phiếu cấp phát'}
            </button>
          )
        }
      />

      {/* Status Filter Tabs */}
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
        <EmptyState title="Chưa có phiếu cấp phát nào" />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Mã phiếu & Ngày tạo</th>
                  <th className="px-4 py-3.5">Danh mục / Tài sản gán</th>
                  <th className="px-4 py-3.5">Người nhận & Phòng ban</th>
                  <th className="px-4 py-3.5">Lý do</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => {
                  const assetObj = typeof t.asset_id === 'object' ? t.asset_id : null;
                  const assigneeId = getPopulatedId(t.assignee_id);
                  const canConfirmMe = user?.role === 'EMPLOYEE' && assigneeId === user.id && t.status === 'PENDING_RECEIPT';

                  return (
                    <tr key={t._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-bold text-indigo-600">{t.request_code}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{formatDate(t.created_at)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-slate-800">{getPopulatedName(t.category_id)}</p>
                        {assetObj ? (
                          <p className="text-xs text-indigo-700 font-mono mt-0.5">
                            {assetObj.asset_code} · {assetObj.name}
                          </p>
                        ) : (
                          <p className="text-[11px] text-amber-600 italic mt-0.5">Chưa gán mã tài sản</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-slate-800">{getPopulatedName(t.assignee_id)}</p>
                        <p className="text-xs text-slate-500">{getPopulatedName(t.target_department_id)}</p>
                      </td>
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="text-xs text-slate-700 line-clamp-2">{t.reason}</p>
                        {t.reject_reason && (
                          <p className="text-[11px] text-rose-600 mt-1">Từ chối: {t.reject_reason}</p>
                        )}
                        {t.handover_condition && (
                          <p className="text-[11px] text-emerald-700 mt-1">Nhận: {t.handover_condition}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <TicketStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          {canApprove && t.status === 'PENDING_APPROVAL' && (
                            <>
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
                            </>
                          )}
                          {isAssetMgr && t.status === 'WAITING_HANDOVER' && (
                            <button
                              type="button"
                              disabled={handoverMutation.isPending}
                              onClick={() => handoverMutation.mutate(t._id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              Xuất bàn giao
                            </button>
                          )}
                          {canConfirmMe && (
                            <button
                              type="button"
                              onClick={() => setReceiptModal(t)}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                            >
                              <PackageCheck className="w-3.5 h-3.5" />
                              Xác nhận nhận
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={user?.role === 'EMPLOYEE' ? 'Gửi yêu cầu cấp phát tài sản' : 'Lập phiếu cấp phát tài sản'}
        subtitle={
          user?.role === 'EMPLOYEE'
            ? 'Yêu cầu theo loại tài sản — Quản lý sẽ gán mã tài sản cụ thể khi phê duyệt.'
            : 'Có thể chọn đích danh tài sản đang sẵn sàng để giữ chỗ ngay.'
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Loại tài sản *</label>
            <select
              required
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value, asset_id: '' })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Chọn loại tài sản --</option>
              {(categoriesRes?.data || []).map((c) => (
                <option key={c._id} value={c._id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          {isAssetMgr && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Chọn đích danh tài sản (tuỳ chọn, sẽ khóa giữ chỗ cấp phát)
                </label>
                <select
                  value={form.asset_id}
                  onChange={(e) => {
                    const aid = e.target.value;
                    const found = availableAssets.find((a) => a._id === aid);
                    setForm({
                      ...form,
                      asset_id: aid,
                      category_id: found ? getPopulatedId(found.category_id) : form.category_id,
                    });
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                >
                  <option value="">-- Chưa gán mã cụ thể --</option>
                  {filteredAssetsForCreate.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.asset_code} — {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Người nhận *</label>
                  <select
                    required
                    value={form.assignee_id}
                    onChange={(e) => {
                      const uid = e.target.value;
                      const foundUser = (usersRes?.data || []).find((u) => u._id === uid);
                      setForm({
                        ...form,
                        assignee_id: uid,
                        target_department_id: foundUser ? getPopulatedId(foundUser.department_id) : form.target_department_id,
                      });
                    }}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="">-- Chọn nhân sự --</option>
                    {(usersRes?.data || [])
                      .filter((u) => u.is_active !== false)
                      .map((u) => (
                        <option key={u._id} value={u._id}>
                          {u.employee_code} — {u.full_name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phòng ban tiếp nhận *</label>
                  <select
                    required
                    value={form.target_department_id}
                    onChange={(e) => setForm({ ...form, target_department_id: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                  >
                    <option value="">-- Chọn phòng ban --</option>
                    {(departmentsRes?.data || []).map((d) => (
                      <option key={d._id} value={d._id}>
                        {d.code} — {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ngày dự kiến bàn giao</label>
            <input
              type="date"
              value={form.expected_handover_date}
              onChange={(e) => setForm({ ...form, expected_handover_date: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Lý do cấp phát *</label>
            <textarea
              required
              rows={3}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="VD: Cấp máy tính xách tay phục vụ công việc dự án"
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
              {createMutation.isPending ? 'Đang tạo...' : 'Tạo phiếu cấp phát'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Approve / Reject Modal */}
      {approvalModal && (
        <TicketApprovalModal
          open={Boolean(approvalModal)}
          mode={approvalModal.mode}
          ticketCode={approvalModal.ticket.request_code}
          ticketTitle="phiếu cấp phát"
          requireAssetSelection={approvalModal.mode === 'APPROVE' && !approvalModal.ticket.asset_id}
          availableAssets={filteredAssetsForApproval}
          loading={approveMutation.isPending || rejectMutation.isPending}
          onClose={() => setApprovalModal(null)}
          onConfirm={(payload) => {
            if (approvalModal.mode === 'APPROVE') {
              approveMutation.mutate({ id: approvalModal.ticket._id, asset_id: payload.asset_id });
            } else {
              rejectMutation.mutate({ id: approvalModal.ticket._id, reject_reason: payload.reject_reason || '' });
            }
          }}
        />
      )}

      {/* Confirm Receipt Modal */}
      <Modal
        open={Boolean(receiptModal)}
        onClose={() => setReceiptModal(null)}
        title="Xác nhận nhận bàn giao tài sản"
        subtitle={receiptModal ? `Mã phiếu: ${receiptModal.request_code}` : ''}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!receiptModal) return;
            receiptMutation.mutate({ id: receiptModal._id, condition: handoverCondition });
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tình trạng ngoại quan thiết bị lúc nhận *
            </label>
            <textarea
              required
              rows={3}
              value={handoverCondition}
              onChange={(e) => setHandoverCondition(e.target.value)}
              placeholder="Ghi nhận ngoại quan, phụ kiện đi kèm..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReceiptModal(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={receiptMutation.isPending}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              {receiptMutation.isPending ? 'Đang xác nhận...' : 'Xác nhận đã nhận máy'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
