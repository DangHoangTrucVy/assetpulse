import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Wrench, CheckCircle2 } from 'lucide-react';
import { assetApi, maintenanceApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, formatVND, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { TicketStatusBadge } from '../../components/common/TicketStatusBadge';
import { Modal } from '../../components/common/Modal';
import type { MaintenanceRecord } from '../../types';

export const MaintenancesPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [reportOpen, setReportOpen] = useState(false);
  const [acceptTicket, setAcceptTicket] = useState<MaintenanceRecord | null>(null);
  const [completeTicket, setCompleteTicket] = useState<MaintenanceRecord | null>(null);

  const [reportForm, setReportForm] = useState({ asset_id: '', issue_description: '' });
  const [acceptForm, setAcceptForm] = useState({ vendor_or_technician: '', estimated_cost: 0 });
  const [completeForm, setCompleteForm] = useState<{
    actual_cost: number;
    repair_result: string;
    post_status: 'IN_USE' | 'AVAILABLE';
  }>({ actual_cost: 0, repair_result: '', post_status: 'AVAILABLE' });

  const canReport = user?.role === 'EMPLOYEE' || user?.role === 'DEPT_MANAGER' || user?.role === 'ASSET_MANAGER';
  const isAssetMgr = user?.role === 'ASSET_MANAGER';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['maintenances'],
    queryFn: () => maintenanceApi.listMaintenances(),
  });

  const { data: assetsRes } = useQuery({
    queryKey: ['assets-reportable'],
    queryFn: () => assetApi.list({ lock_state: 'UNLOCKED', limit: 100 }),
    enabled: canReport,
  });

  const reportableAssets = (assetsRes?.data || []).filter(
    (a) => a.operational_status === 'IN_USE' || a.operational_status === 'AVAILABLE'
  );

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['maintenances'] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
    queryClient.invalidateQueries({ queryKey: ['assets-reportable'] });
  };

  const reportMutation = useMutation({
    mutationFn: () => maintenanceApi.reportIncident(reportForm),
    onSuccess: (r) => {
      toast.success('Đã gửi phiếu báo hỏng', r.message);
      refreshAll();
      setReportOpen(false);
      setReportForm({ asset_id: '', issue_description: '' });
    },
    onError: (e) => toast.error('Gửi báo hỏng thất bại', extractApiError(e)),
  });

  const acceptMutation = useMutation({
    mutationFn: () =>
      maintenanceApi.accept(acceptTicket!._id, {
        vendor_or_technician: acceptForm.vendor_or_technician,
        estimated_cost: Number(acceptForm.estimated_cost),
      }),
    onSuccess: (r) => {
      toast.success('Đã tiếp nhận sửa chữa', r.message);
      refreshAll();
      setAcceptTicket(null);
      setAcceptForm({ vendor_or_technician: '', estimated_cost: 0 });
    },
    onError: (e) => toast.error('Tiếp nhận thất bại', extractApiError(e)),
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      maintenanceApi.complete(completeTicket!._id, {
        actual_cost: Number(completeForm.actual_cost),
        repair_result: completeForm.repair_result,
        post_status: completeForm.post_status,
      }),
    onSuccess: (r) => {
      toast.success('Hoàn tất bảo trì tài sản!', r.message);
      refreshAll();
      setCompleteTicket(null);
    },
    onError: (e) => toast.error('Hoàn tất bảo trì thất bại', extractApiError(e)),
  });

  const tickets = listRes?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Báo hỏng & Bảo trì / Sửa chữa"
        subtitle="Gửi báo hỏng → Tiếp nhận sửa chữa → Hoàn tất và đưa tài sản trở lại sử dụng hoặc về kho"
        actions={
          canReport && (
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              <Plus className="w-4 h-4" />
              Báo hỏng thiết bị
            </button>
          )
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : tickets.length === 0 ? (
        <EmptyState title="Chưa có phiếu báo hỏng / bảo trì nào" />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Mã phiếu</th>
                  <th className="px-4 py-3.5">Tài sản</th>
                  <th className="px-4 py-3.5">Mô tả sự cố & Đơn vị sửa</th>
                  <th className="px-4 py-3.5 text-right">Chi phí (Dự kiến / Thực tế)</th>
                  <th className="px-4 py-3.5">Trạng thái</th>
                  <th className="px-4 py-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tickets.map((t) => {
                  const assetObj = typeof t.asset_id === 'object' ? t.asset_id : null;
                  return (
                    <tr key={t._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-bold text-indigo-600">{t.maintenance_code}</p>
                        <p className="text-[11px] text-slate-400">{formatDate(t.created_at)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-mono text-xs font-semibold text-slate-800">{assetObj?.asset_code || '—'}</p>
                        <p className="text-xs text-slate-600">{assetObj?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 max-w-sm">
                        <p className="text-xs text-slate-800">{t.issue_description}</p>
                        {t.vendor_or_technician && (
                          <p className="text-[11px] text-slate-500 mt-0.5">Đơn vị sửa: {t.vendor_or_technician}</p>
                        )}
                        {t.repair_result && (
                          <p className="text-[11px] text-emerald-700 mt-0.5">Kết quả: {t.repair_result}</p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums">
                        <p className="text-slate-500">DK: {formatVND(t.estimated_cost)}</p>
                        <p className="font-semibold text-slate-900">TT: {formatVND(t.actual_cost)}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <TicketStatusBadge status={t.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {isAssetMgr && t.status === 'REPORTED' && (
                          <button
                            type="button"
                            onClick={() => setAcceptTicket(t)}
                            className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            Tiếp nhận sửa
                          </button>
                        )}
                        {isAssetMgr && t.status === 'IN_PROGRESS' && (
                          <button
                            type="button"
                            onClick={() => {
                              const hasAssignee = Boolean(assetObj?.assignee_id);
                              setCompleteForm({
                                actual_cost: t.estimated_cost || 0,
                                repair_result: '',
                                post_status: hasAssignee ? 'IN_USE' : 'AVAILABLE',
                              });
                              setCompleteTicket(t);
                            }}
                            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Hoàn tất sửa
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

      {/* Report Incident Modal */}
      <Modal
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Báo hỏng thiết bị"
        subtitle="Thiết bị sẽ được tạm khóa giao dịch để tránh điều chuyển nhầm trong lúc chờ tiếp nhận sửa chữa."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            reportMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tài sản gặp sự cố *</label>
            <select
              required
              value={reportForm.asset_id}
              onChange={(e) => setReportForm({ ...reportForm, asset_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="">-- Chọn tài sản --</option>
              {reportableAssets.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.asset_code} — {a.name} ({getPopulatedName(a.department_id)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mô tả tình trạng hư hỏng *</label>
            <textarea
              required
              rows={3}
              value={reportForm.issue_description}
              onChange={(e) => setReportForm({ ...reportForm, issue_description: e.target.value })}
              placeholder="Mô tả chi tiết lỗi phát sinh..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setReportOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={reportMutation.isPending}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              {reportMutation.isPending ? 'Đang gửi...' : 'Gửi báo hỏng'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Accept Maintenance Modal */}
      <Modal
        open={Boolean(acceptTicket)}
        onClose={() => setAcceptTicket(null)}
        title="Tiếp nhận Sửa chữa / Bảo trì"
        subtitle={acceptTicket ? `Mã phiếu: ${acceptTicket.maintenance_code}` : ''}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            acceptMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Đơn vị bảo hành / Kỹ thuật viên</label>
            <input
              type="text"
              value={acceptForm.vendor_or_technician}
              onChange={(e) => setAcceptForm({ ...acceptForm, vendor_or_technician: e.target.value })}
              placeholder="VD: Trung tâm bảo hành chính hãng / Bộ phận kỹ thuật"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Chi phí dự kiến (VNĐ)</label>
            <input
              type="number"
              min={0}
              value={acceptForm.estimated_cost}
              onChange={(e) => setAcceptForm({ ...acceptForm, estimated_cost: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setAcceptTicket(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={acceptMutation.isPending}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700"
            >
              {acceptMutation.isPending ? 'Đang xử lý...' : 'Xác nhận tiếp nhận'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Complete Maintenance Modal */}
      <Modal
        open={Boolean(completeTicket)}
        onClose={() => setCompleteTicket(null)}
        title="Hoàn tất Bảo trì & Đưa vào vận hành"
        subtitle={completeTicket ? `Mã phiếu: ${completeTicket.maintenance_code}` : ''}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            completeMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Chi phí thực tế (VNĐ)</label>
            <input
              type="number"
              min={0}
              value={completeForm.actual_cost}
              onChange={(e) => setCompleteForm({ ...completeForm, actual_cost: Number(e.target.value) })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Trạng thái tài sản sau sửa chữa *</label>
            <select
              value={completeForm.post_status}
              onChange={(e) => setCompleteForm({ ...completeForm, post_status: e.target.value as 'IN_USE' | 'AVAILABLE' })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="AVAILABLE">Đưa về kho sẵn sàng (gỡ người giữ cũ)</option>
              <option value="IN_USE">Trả lại người đang sử dụng trước đó</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Kết quả sửa chữa</label>
            <textarea
              rows={3}
              value={completeForm.repair_result}
              onChange={(e) => setCompleteForm({ ...completeForm, repair_result: e.target.value })}
              placeholder="VD: Đã thay màn hình mới, hoạt động ổn định"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setCompleteTicket(null)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={completeMutation.isPending}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {completeMutation.isPending ? 'Đang lưu...' : 'Hoàn tất bảo trì'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
