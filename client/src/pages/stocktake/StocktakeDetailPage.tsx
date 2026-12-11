import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Lock, Save, ShieldAlert } from 'lucide-react';
import { stocktakeApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, getPopulatedId, getPopulatedName } from '../../utils/format';
import { LoadingSpinner } from '../../components/common/PageHeader';
import { OperationalStatusBadge } from '../../components/common/OperationalStatusBadge';
import { LockStateBadge } from '../../components/common/LockStateBadge';
import { Modal } from '../../components/common/Modal';
import type { StocktakeItem, StocktakeResult } from '../../types';

const RESULT_META: Record<StocktakeResult, { label: string; cls: string }> = {
  PENDING: { label: 'Chưa kiểm', cls: 'bg-slate-100 text-slate-600' },
  MATCHED: { label: 'Khớp thực tế', cls: 'bg-emerald-50 text-emerald-700' },
  MISPLACED: { label: 'Sai vị trí', cls: 'bg-amber-50 text-amber-700' },
  DAMAGED: { label: 'Hư hỏng', cls: 'bg-orange-50 text-orange-700' },
  MISSING: { label: 'Thất lạc', cls: 'bg-rose-50 text-rose-700' },
};

export const StocktakeDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'main' | 'locked'>('main');
  const [draftEdits, setDraftEdits] = useState<Record<string, { result: StocktakeResult; note: string }>>({});
  const [completeSummary, setCompleteSummary] = useState<{
    stats: { total: number; matched: number; misplaced: number; damaged: number; missing: number };
    generated_follow_ups: Array<{ type: string; code: string; asset_id: string }>;
  } | null>(null);

  const canCheck = user?.role === 'ASSET_MANAGER' || user?.role === 'DEPT_MANAGER';
  const canComplete = user?.role === 'ASSET_MANAGER';

  const { data: res, isLoading } = useQuery({
    queryKey: ['stocktake', id],
    queryFn: () => stocktakeApi.getById(id!),
    enabled: Boolean(id),
  });

  const updateItemMutation = useMutation({
    mutationFn: ({ assetId, result, note }: { assetId: string; result: StocktakeResult; note: string }) =>
      stocktakeApi.updateItem(id!, assetId, { result, note }),
    onSuccess: () => {
      toast.success('Đã lưu kết quả kiểm kê');
      queryClient.invalidateQueries({ queryKey: ['stocktake', id] });
    },
    onError: (e) => toast.error('Không thể cập nhật dòng kiểm kê', extractApiError(e)),
  });

  const completeMutation = useMutation({
    mutationFn: () => stocktakeApi.complete(id!),
    onSuccess: (r) => {
      toast.success('Đã chốt đợt kiểm kê thành công!', r.message);
      queryClient.invalidateQueries({ queryKey: ['stocktake', id] });
      queryClient.invalidateQueries({ queryKey: ['stocktakes'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      setCompleteSummary({
        stats: r.data.stats,
        generated_follow_ups: r.data.generated_follow_ups,
      });
    },
    onError: (e) => toast.error('Chốt đợt kiểm kê thất bại', extractApiError(e)),
  });

  if (isLoading) return <LoadingSpinner />;
  const stk = res?.data;
  if (!stk) return <div className="p-6 text-rose-600">Không tìm thấy đợt kiểm kê.</div>;

  const allItems = stk.items || [];
  const mainItems = allItems.filter((i) => !i.is_locked_by_other_flow);
  const lockedOtherItems = allItems.filter((i) => i.is_locked_by_other_flow);

  const checkedCount = mainItems.filter((i) => i.result !== 'PENDING').length;
  const pendingCount = mainItems.length - checkedCount;
  const progress = mainItems.length > 0 ? Math.round((checkedCount / mainItems.length) * 100) : 100;

  const getDraft = (item: StocktakeItem) => {
    const aid = getPopulatedId(item.asset_id);
    return draftEdits[aid] || { result: item.result, note: item.note || '' };
  };

  return (
    <div className="space-y-5">
      <div>
        <Link
          to="/stocktakes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Quay lại danh sách kiểm kê
        </Link>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-0.5 rounded-md">
                  {stk.stocktake_code}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    stk.status === 'COMPLETED' ? 'bg-emerald-50 text-emerald-700' : 'bg-indigo-50 text-indigo-700'
                  }`}
                >
                  {stk.status === 'COMPLETED' ? 'Đã chốt sổ' : 'Đang kiểm kê'}
                </span>
              </div>
              <h1 className="text-xl font-bold text-slate-900 mt-2">{stk.title}</h1>
              <p className="text-xs text-slate-500 mt-1">
                Thời gian: {formatDate(stk.start_date)} → {formatDate(stk.end_date)} · Phạm vi:{' '}
                <strong>
                  {stk.scope_type === 'ALL'
                    ? 'Toàn công ty'
                    : stk.scope_type === 'DEPARTMENT'
                      ? getPopulatedName(stk.department_id)
                      : stk.location_code}
                </strong>
              </p>
            </div>

            {canComplete && stk.status === 'IN_PROGRESS' && (
              <button
                type="button"
                disabled={pendingCount > 0 || completeMutation.isPending}
                title={pendingCount > 0 ? `Còn ${pendingCount} tài sản chưa kiểm kê` : 'Chốt đợt kiểm kê'}
                onClick={() => completeMutation.mutate()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <CheckCircle2 className="w-4 h-4" />
                {completeMutation.isPending ? 'Đang chốt...' : 'Chốt đợt kiểm kê'}
              </button>
            )}
          </div>

          {/* Progress Bar */}
          <div>
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-slate-600 font-medium">
                Tiến độ kiểm kê: <strong>{checkedCount}</strong> / {mainItems.length} tài sản
              </span>
              <span className="font-mono font-bold text-indigo-700">{progress}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        </div>
      </div>

      {/* 2 Clear Tabs matching SRS v1.1 Flow 7 */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex border-b border-slate-100 px-4">
          <button
            type="button"
            onClick={() => setActiveTab('main')}
            className={`px-4 py-3.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'main'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Danh sách tài sản kiểm kê ({mainItems.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('locked')}
            className={`inline-flex items-center gap-1.5 px-4 py-3.5 text-xs font-bold border-b-2 transition-colors ${
              activeTab === 'locked'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            Tài sản vướng giao dịch dở dang ({lockedOtherItems.length})
          </button>
        </div>

        {activeTab === 'main' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Tài sản</th>
                  <th className="px-4 py-3">Dữ liệu đối chiếu</th>
                  <th className="px-4 py-3">Kết quả kiểm kê</th>
                  <th className="px-4 py-3">Ghi chú chênh lệch</th>
                  {stk.status === 'IN_PROGRESS' && canCheck && <th className="px-4 py-3 text-right">Lưu</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {mainItems.map((item) => {
                  const assetObj = typeof item.asset_id === 'object' ? item.asset_id : null;
                  const aid = getPopulatedId(item.asset_id);
                  const draft = getDraft(item);
                  const needsNote = draft.result !== 'PENDING' && draft.result !== 'MATCHED';

                  return (
                    <tr key={aid} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <Link to={`/assets/${aid}`} className="font-mono font-bold text-indigo-600 hover:underline">
                          {assetObj?.asset_code || aid}
                        </Link>
                        <p className="text-slate-800 font-medium">{assetObj?.name || '—'}</p>
                      </td>
                      <td className="px-4 py-3 space-y-1">
                        <p className="text-slate-700">
                          {getPopulatedName(item.expected_department_id)} · {getPopulatedName(item.expected_assignee_id, 'Kho')}
                        </p>
                        <OperationalStatusBadge status={item.expected_status} />
                      </td>
                      <td className="px-4 py-3">
                        {stk.status === 'IN_PROGRESS' && canCheck ? (
                          <select
                            value={draft.result}
                            onChange={(e) =>
                              setDraftEdits((prev) => ({
                                ...prev,
                                [aid]: { ...draft, result: e.target.value as StocktakeResult },
                              }))
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                          >
                            <option value="PENDING">-- Chọn kết quả --</option>
                            <option value="MATCHED">Khớp thực tế</option>
                            <option value="MISPLACED">Sai vị trí</option>
                            <option value="DAMAGED">Hư hỏng (mở phiếu bảo trì)</option>
                            <option value="MISSING">Thất lạc (lập biên bản báo mất)</option>
                          </select>
                        ) : (
                          <span className={`rounded-full px-2.5 py-0.5 font-semibold ${RESULT_META[item.result].cls}`}>
                            {RESULT_META[item.result].label}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {stk.status === 'IN_PROGRESS' && canCheck ? (
                          <input
                            type="text"
                            value={draft.note}
                            onChange={(e) =>
                              setDraftEdits((prev) => ({
                                ...prev,
                                [aid]: { ...draft, note: e.target.value },
                              }))
                            }
                            placeholder={needsNote ? 'Bắt buộc nhập ghi chú lệch...' : 'Ghi chú (tuỳ chọn)'}
                            className={`w-full min-w-[200px] rounded-lg border px-2.5 py-1.5 text-xs ${
                              needsNote && !draft.note.trim() ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200'
                            }`}
                          />
                        ) : (
                          <span className="text-slate-600">{item.note || '—'}</span>
                        )}
                      </td>
                      {stk.status === 'IN_PROGRESS' && canCheck && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={draft.result === 'PENDING' || (needsNote && !draft.note.trim()) || updateItemMutation.isPending}
                            onClick={() => updateItemMutation.mutate({ assetId: aid, result: draft.result, note: draft.note })}
                            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
                          >
                            <Save className="w-3.5 h-3.5" />
                            Lưu
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5 space-y-3">
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                Các tài sản dưới đây đang có chứng từ dở dang (điều chuyển, bảo trì, thanh lý...) tại thời điểm mở kiểm kê nên hệ thống <strong>không ghi đè khóa</strong>. Danh sách này chỉ đọc để đối chiếu.
              </p>
            </div>
            {lockedOtherItems.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-8">Không có tài sản nào vướng giao dịch dở dang.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl">
                {lockedOtherItems.map((item) => {
                  const assetObj = typeof item.asset_id === 'object' ? item.asset_id : null;
                  const aid = getPopulatedId(item.asset_id);
                  return (
                    <div key={aid} className="p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <Link to={`/assets/${aid}`} className="font-mono font-bold text-indigo-600 hover:underline">
                          {assetObj?.asset_code || aid}
                        </Link>
                        <p className="text-slate-700 font-medium">{assetObj?.name || '—'}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                          Chứng từ vướng: {item.other_flow_code}
                        </span>
                        {assetObj && <LockStateBadge lockState={assetObj.lock_state} lockedBy={assetObj.locked_by} />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Summary modal after completing */}
      <Modal
        open={Boolean(completeSummary)}
        onClose={() => setCompleteSummary(null)}
        title="Tổng kết Chốt đợt Kiểm kê"
      >
        {completeSummary && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-xl bg-emerald-50 p-3">
                <p className="text-xs text-emerald-700">Khớp</p>
                <p className="text-xl font-extrabold text-emerald-900">{completeSummary.stats.matched}</p>
              </div>
              <div className="rounded-xl bg-amber-50 p-3">
                <p className="text-xs text-amber-700">Sai vị trí</p>
                <p className="text-xl font-extrabold text-amber-900">{completeSummary.stats.misplaced}</p>
              </div>
              <div className="rounded-xl bg-orange-50 p-3">
                <p className="text-xs text-orange-700">Hư hỏng</p>
                <p className="text-xl font-extrabold text-orange-900">{completeSummary.stats.damaged}</p>
              </div>
              <div className="rounded-xl bg-rose-50 p-3">
                <p className="text-xs text-rose-700">Thất lạc</p>
                <p className="text-xl font-extrabold text-rose-900">{completeSummary.stats.missing}</p>
              </div>
            </div>

            {completeSummary.generated_follow_ups.length > 0 && (
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4">
                <p className="text-xs font-bold text-indigo-900 mb-2">
                  Chứng từ xử lý tự động đã được hệ thống sinh ra:
                </p>
                <ul className="space-y-1 text-xs font-mono text-indigo-800">
                  {completeSummary.generated_follow_ups.map((f, idx) => (
                    <li key={idx}>
                      • {f.type === 'MAINTENANCE' ? 'Phiếu bảo trì' : 'Biên bản báo mất'}: <strong>{f.code}</strong>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setCompleteSummary(null)}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Đóng
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
