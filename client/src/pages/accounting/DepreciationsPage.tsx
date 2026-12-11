import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Calculator, Lock, RefreshCw, Download, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { depreciationApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { downloadCSV, extractApiError, formatDateTime, formatVND } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { Modal } from '../../components/common/Modal';

export const DepreciationsPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const currentYYYYMM = new Date().toISOString().slice(0, 7);
  const [selectedPeriod, setSelectedPeriod] = useState(currentYYYYMM);
  const [confirmPostOpen, setConfirmPostOpen] = useState(false);

  const isAssetMgr = user?.role === 'ASSET_MANAGER';

  const periodsQuery = useQuery({
    queryKey: ['depreciation-periods'],
    queryFn: () => depreciationApi.listPeriods(),
  });

  const detailQuery = useQuery({
    queryKey: ['depreciation-detail', selectedPeriod],
    queryFn: () => depreciationApi.getPeriodDetail(selectedPeriod),
    retry: false,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['depreciation-periods'] });
    queryClient.invalidateQueries({ queryKey: ['depreciation-detail', selectedPeriod] });
    queryClient.invalidateQueries({ queryKey: ['assets'] });
  };

  const generateMutation = useMutation({
    mutationFn: () => depreciationApi.generateDraft(selectedPeriod),
    onSuccess: (r) => {
      toast.success('Đã tính bảng khấu hao nháp', r.message);
      refreshAll();
    },
    onError: (e) => toast.error('Không thể chạy tính khấu hao', extractApiError(e)),
  });

  const postMutation = useMutation({
    mutationFn: () => depreciationApi.postPeriod(selectedPeriod),
    onSuccess: (r) => {
      toast.success('Chốt sổ kỳ khấu hao thành công!', r.message);
      refreshAll();
      setConfirmPostOpen(false);
    },
    onError: (e) => toast.error('Chốt sổ thất bại', extractApiError(e)),
  });

  const periods = periodsQuery.data?.data || [];
  const currentPeriodDoc = detailQuery.isError ? null : detailQuery.data?.data?.period || null;
  const entries = detailQuery.isError ? [] : detailQuery.data?.data?.entries || [];

  const handleExport = () => {
    downloadCSV(
      `assetpulse-depreciation-${selectedPeriod}.csv`,
      ['Kỳ', 'Mã TS', 'Tên tài sản', 'Nguyên giá', 'Giá trị trước kỳ', 'Khấu hao kỳ', 'KH lũy kế sau kỳ', 'Giá trị sau kỳ', 'Trạng thái'],
      entries.map((e) => {
        const assetObj = typeof e.asset_id === 'object' ? e.asset_id : null;
        return [
          e.period_key,
          assetObj?.asset_code || '',
          assetObj?.name || '',
          e.original_cost_snapshot,
          e.nbv_before,
          e.depreciation_amount,
          e.accumulated_after,
          e.nbv_after,
          e.status,
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tính & Chốt khấu hao theo kỳ"
        subtitle="Tính toán khấu hao đường thẳng theo từng tháng (Bản nháp → Đã chốt sổ) và tự động cập nhật giá trị tài sản"
      />

      {/* Period Control Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              Chọn kỳ kế toán (Tháng / Năm)
            </label>
            <input
              type="month"
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono font-semibold text-slate-900"
            />
          </div>

          <div className="pt-4">
            {!currentPeriodDoc ? (
              <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                Chưa chạy bảng tính
              </span>
            ) : currentPeriodDoc.status === 'DRAFT' ? (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                Bản nháp
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Đã chốt sổ vĩnh viễn
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAssetMgr && !currentPeriodDoc && (
            <button
              type="button"
              disabled={generateMutation.isPending}
              onClick={() => generateMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <Calculator className="w-4 h-4" />
              {generateMutation.isPending ? 'Đang tính...' : 'Chạy tính khấu hao nháp'}
            </button>
          )}

          {isAssetMgr && currentPeriodDoc?.status === 'DRAFT' && (
            <>
              <button
                type="button"
                disabled={generateMutation.isPending}
                onClick={() => generateMutation.mutate()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="w-4 h-4" />
                Tính lại bảng nháp
              </button>
              <button
                type="button"
                onClick={() => setConfirmPostOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Lock className="w-4 h-4" />
                Chốt sổ kỳ này
              </button>
            </>
          )}

          {entries.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="w-4 h-4" />
              Xuất CSV
            </button>
          )}
        </div>
      </div>

      {/* Period Summary Stats */}
      {currentPeriodDoc && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Tổng số tài sản trích KH</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{currentPeriodDoc.total_assets}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Tổng chi phí khấu hao kỳ {currentPeriodDoc.period_key}</p>
            <p className="text-2xl font-extrabold text-indigo-700 font-mono mt-1 tabular-nums">
              {formatVND(currentPeriodDoc.total_depreciation_amount)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Thời điểm chốt sổ</p>
            <p className="text-sm font-semibold text-slate-800 mt-2">
              {currentPeriodDoc.posted_at ? formatDateTime(currentPeriodDoc.posted_at) : 'Chưa chốt (Đang ở bản nháp)'}
            </p>
          </div>
        </div>
      )}

      {/* Detail Table */}
      {detailQuery.isLoading ? (
        <LoadingSpinner />
      ) : entries.length === 0 ? (
        <EmptyState
          title={`Chưa có bảng kê khấu hao cho kỳ ${selectedPeriod}`}
          description="Quản lý tài sản có thể bấm 'Chạy tính khấu hao nháp' để tổng hợp chi phí khấu hao cho tất cả tài sản đủ điều kiện trong kỳ."
        />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Tài sản</th>
                  <th className="px-4 py-3.5 text-right">Nguyên giá</th>
                  <th className="px-4 py-3.5 text-right">Giá trị trước kỳ</th>
                  <th className="px-4 py-3.5 text-right">Trích khấu hao kỳ này</th>
                  <th className="px-4 py-3.5 text-right">Khấu hao lũy kế sau kỳ</th>
                  <th className="px-4 py-3.5 text-right">Giá trị còn lại sau kỳ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                {entries.map((entry) => {
                  const assetObj = typeof entry.asset_id === 'object' ? entry.asset_id : null;
                  return (
                    <tr key={entry._id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-sans">
                        <p className="font-mono font-bold text-indigo-700">{assetObj?.asset_code || '—'}</p>
                        <p className="text-slate-700">{assetObj?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">{formatVND(entry.original_cost_snapshot)}</td>
                      <td className="px-4 py-3 text-right text-slate-700">{formatVND(entry.nbv_before)}</td>
                      <td className="px-4 py-3 text-right font-bold text-amber-700">
                        -{formatVND(entry.depreciation_amount)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-700">{formatVND(entry.accumulated_after)}</td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-700">{formatVND(entry.nbv_after)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* History of Periods */}
      {periods.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-3">Lịch sử các kỳ khấu hao đã tạo</h2>
          <div className="flex flex-wrap gap-2">
            {periods.map((p) => (
              <button
                key={p._id}
                type="button"
                onClick={() => setSelectedPeriod(p.period_key)}
                className={`rounded-xl border px-3.5 py-2 text-left text-xs transition-all ${
                  selectedPeriod === p.period_key
                    ? 'border-indigo-500 bg-indigo-50 text-indigo-900'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{p.period_key}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                      p.status === 'POSTED' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {p.status === 'POSTED' ? 'Đã chốt' : 'Nháp'}
                  </span>
                </div>
                <p className="font-mono text-[11px] text-slate-500 mt-1">{formatVND(p.total_depreciation_amount)}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Confirm Post Modal */}
      <Modal
        open={confirmPostOpen}
        onClose={() => setConfirmPostOpen(false)}
        title={`Xác nhận Chốt sổ Khấu hao kỳ ${selectedPeriod}`}
      >
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Sau khi chốt sổ, số liệu kỳ <strong className="font-mono">{selectedPeriod}</strong> sẽ bị khóa vĩnh viễn, không thể tính lại và hệ thống sẽ trừ trực tiếp vào giá trị còn lại của{' '}
              <strong>{currentPeriodDoc?.total_assets || 0} tài sản</strong> kèm lưu nhật ký kiểm toán.
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmPostOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm"
            >
              Hủy
            </button>
            <button
              type="button"
              disabled={postMutation.isPending}
              onClick={() => postMutation.mutate()}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              {postMutation.isPending ? 'Đang chốt sổ...' : 'Chốt sổ vĩnh viễn'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
