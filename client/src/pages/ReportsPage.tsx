import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Filter } from 'lucide-react';
import { assetApi, reportApi } from '../api/services';
import { AUDIT_ACTION_LABELS } from '../constants/enums';
import { downloadCSV, formatDateTime, formatVND } from '../utils/format';
import { PageHeader, LoadingSpinner } from '../components/common/PageHeader';
import { AuditTimeline } from '../components/common/AuditTimeline';

export const ReportsPage: React.FC = () => {
  const [action, setAction] = useState('');
  const [assetId, setAssetId] = useState('');
  const [page, setPage] = useState(1);

  const summaryQuery = useQuery({
    queryKey: ['report-summary'],
    queryFn: () => reportApi.getSummary(),
  });

  const assetsQuery = useQuery({
    queryKey: ['assets-filter-options'],
    queryFn: () => assetApi.list({ limit: 100 }),
  });

  const logsQuery = useQuery({
    queryKey: ['audit-logs', { action, assetId, page }],
    queryFn: () =>
      reportApi.getAuditLogs({
        action: action || undefined,
        asset_id: assetId || undefined,
        page,
        limit: 20,
      }),
  });

  const logs = logsQuery.data?.data || [];
  const meta = logsQuery.data?.meta;
  const summary = summaryQuery.data?.data;

  const handleExportAuditCSV = () => {
    downloadCSV(
      `assetpulse-audit-logs-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Thời gian', 'Hành động', 'Tài sản', 'Người thực hiện', 'Vai trò', 'Loại chứng từ', 'Lý do'],
      logs.map((l) => {
        const assetObj = typeof l.asset_id === 'object' ? l.asset_id : null;
        const actorObj = typeof l.actor_id === 'object' ? l.actor_id : null;
        return [
          formatDateTime(l.created_at),
          l.action,
          assetObj ? `${assetObj.asset_code} - ${assetObj.name}` : '',
          actorObj ? `${actorObj.employee_code} - ${actorObj.full_name}` : '',
          actorObj?.role || '',
          l.reference_type || '',
          l.reason || '',
        ];
      })
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Báo cáo tổng hợp & Nhật ký kiểm toán"
        subtitle="Truy vết bất biến toàn bộ biến động tài sản và xuất báo cáo CSV theo bộ lọc"
        actions={
          <button
            type="button"
            disabled={logs.length === 0}
            onClick={handleExportAuditCSV}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Xuất nhật ký (CSV)
          </button>
        }
      />

      {/* Department Valuation Table */}
      {summary && summary.department_valuation.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">Báo cáo Giá trị Tài sản theo Phòng ban</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Phòng ban</th>
                  <th className="px-5 py-3 text-right">Số lượng tài sản</th>
                  <th className="px-5 py-3 text-right">Tổng nguyên giá</th>
                  <th className="px-5 py-3 text-right">Tổng giá trị còn lại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {summary.department_valuation.map((d) => (
                  <tr key={d.department_id || d.department_code}>
                    <td className="px-5 py-3">
                      <span className="font-mono text-xs font-bold text-indigo-700 mr-2">{d.department_code}</span>
                      <span className="text-slate-800 font-medium">{d.department_name}</span>
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{d.asset_count}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums">{formatVND(d.total_original_cost)}</td>
                    <td className="px-5 py-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                      {formatVND(d.total_nbv)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit Log Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Tra cứu nhật ký kiểm toán bất biến</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={assetId}
              onChange={(e) => {
                setAssetId(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Tất cả tài sản</option>
              {(assetsQuery.data?.data || []).map((a) => (
                <option key={a._id} value={a._id}>
                  {a.asset_code} — {a.name}
                </option>
              ))}
            </select>

            <select
              value={action}
              onChange={(e) => {
                setAction(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs"
            >
              <option value="">Tất cả loại hành động</option>
              {Object.entries(AUDIT_ACTION_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>

        {logsQuery.isLoading ? <LoadingSpinner /> : <AuditTimeline logs={logs} showAsset />}

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-600">
            <span>
              Trang <strong>{meta.page}</strong> / {meta.totalPages} ({meta.total} bản ghi)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={page >= meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
