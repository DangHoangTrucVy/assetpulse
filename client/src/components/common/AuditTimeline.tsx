import React from 'react';
import { History, ArrowRight } from 'lucide-react';
import { AUDIT_ACTION_LABELS, ROLE_META } from '../../constants/enums';
import { formatDateTime } from '../../utils/format';
import type { AuditLog, UserRole } from '../../types';

interface Props {
  logs: AuditLog[];
  showAsset?: boolean;
}

const REF_TYPE_LABELS: Record<string, string> = {
  ALLOCATION: 'Phiếu cấp phát',
  TRANSFER: 'Phiếu điều chuyển',
  RETURN: 'Phiếu thu hồi',
  MAINTENANCE: 'Phiếu bảo trì',
  ADJUSTMENT: 'Phiếu điều chỉnh giá',
  DISPOSAL: 'Phiếu thanh lý',
  LOST_REPORT: 'Biên bản báo mất',
  STOCKTAKE: 'Đợt kiểm kê',
};

function renderValueMap(obj?: Record<string, unknown> | null) {
  if (!obj || Object.keys(obj).length === 0) return <span className="text-slate-400 italic">Không có</span>;
  return (
    <div className="space-y-0.5">
      {Object.entries(obj).map(([k, v]) => (
        <div key={k} className="text-[11px] font-mono break-all">
          <span className="text-slate-500">{k}:</span>{' '}
          <span className="text-slate-800 font-medium">{v === null || v === undefined ? 'Trống' : String(v)}</span>
        </div>
      ))}
    </div>
  );
}

export const AuditTimeline: React.FC<Props> = ({ logs, showAsset = false }) => {
  if (!logs.length) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-slate-400">
        <History className="w-8 h-8 mb-2 opacity-60" />
        <p className="text-sm">Chưa có bản ghi nhật ký kiểm toán nào.</p>
      </div>
    );
  }

  return (
    <div className="relative pl-6 space-y-5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-px before:bg-slate-200">
      {logs.map((log) => {
        const actor = typeof log.actor_id === 'object' ? log.actor_id : null;
        const assetObj = typeof log.asset_id === 'object' ? log.asset_id : null;
        const roleMeta = actor?.role ? ROLE_META[actor.role as UserRole] : null;
        const actionLabel = AUDIT_ACTION_LABELS[log.action] || log.action;

        return (
          <div key={log._id} className="relative">
            <span className="absolute -left-6 top-1.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-indigo-600 shadow-sm" />
            <div className="rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    {actionLabel}
                  </span>
                  {showAsset && assetObj && (
                    <span className="text-xs font-mono text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                      {assetObj.asset_code} · {assetObj.name}
                    </span>
                  )}
                </div>
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  {formatDateTime(log.created_at)}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span>
                  Thực hiện bởi: <strong className="text-slate-800">{actor?.full_name || 'Hệ thống'}</strong>
                  {actor?.employee_code ? ` (${actor.employee_code})` : ''}
                </span>
                {roleMeta && (
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.className}`}>
                    {roleMeta.shortLabel}
                  </span>
                )}
                {log.reference_type && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                    Nguồn: {REF_TYPE_LABELS[log.reference_type] || log.reference_type}
                  </span>
                )}
              </div>

              {log.reason && (
                <p className="mt-2 text-xs text-slate-600 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                  <span className="font-medium text-slate-700">Lý do:</span> {log.reason}
                </p>
              )}

              {(log.old_value || log.new_value) && (
                <div className="mt-3 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2 items-center rounded-lg border border-slate-100 bg-slate-50/70 p-3">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Giá trị cũ</p>
                    {renderValueMap(log.old_value)}
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 hidden md:block" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500 mb-1">Giá trị mới</p>
                    {renderValueMap(log.new_value)}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
