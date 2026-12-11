import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, ClipboardCheck, ArrowUpRight } from 'lucide-react';
import { adminApi, stocktakeApi } from '../../api/services';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { extractApiError, formatDate, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { Modal } from '../../components/common/Modal';

export const StocktakesListPage: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<{
    title: string;
    scope_type: 'ALL' | 'DEPARTMENT' | 'LOCATION';
    department_id: string;
    location_code: string;
    start_date: string;
    end_date: string;
  }>({
    title: '',
    scope_type: 'ALL',
    department_id: '',
    location_code: '',
    start_date: today,
    end_date: nextWeek,
  });

  const canCreate = user?.role === 'ASSET_MANAGER';

  const { data: listRes, isLoading } = useQuery({
    queryKey: ['stocktakes'],
    queryFn: () => stocktakeApi.list(),
  });

  const { data: departmentsRes } = useQuery({
    queryKey: ['departments'],
    queryFn: () => adminApi.listDepartments(),
  });

  const departments = departmentsRes?.data || [];
  const allLocations = useMemo(
    () =>
      departments.flatMap((d) =>
        (d.locations || []).map((loc) => ({ code: loc.code, name: `${loc.code} — ${loc.name} (${d.code})` }))
      ),
    [departments]
  );

  const createMutation = useMutation({
    mutationFn: () =>
      stocktakeApi.create({
        title: form.title,
        scope_type: form.scope_type,
        department_id: form.scope_type === 'DEPARTMENT' ? form.department_id : null,
        location_code: form.scope_type === 'LOCATION' ? form.location_code : null,
        start_date: form.start_date,
        end_date: form.end_date,
      }),
    onSuccess: (r) => {
      toast.success('Đã mở đợt kiểm kê và chốt dữ liệu đối chiếu', r.message);
      queryClient.invalidateQueries({ queryKey: ['stocktakes'] });
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      setCreateOpen(false);
      navigate(`/stocktakes/${r.data._id}`);
    },
    onError: (e) => toast.error('Không thể tạo đợt kiểm kê', extractApiError(e)),
  });

  const sessions = listRes?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kiểm kê & Đối soát tài sản"
        subtitle="Tự động chốt dữ liệu đối chiếu, khóa tài sản kiểm kê và tự sinh phiếu xử lý cho các tài sản chênh lệch khi hoàn tất"
        actions={
          canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="w-4 h-4" />
              Mở đợt kiểm kê mới
            </button>
          )
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : sessions.length === 0 ? (
        <EmptyState title="Chưa có đợt kiểm kê nào" />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {sessions.map((s) => (
            <Link
              key={s._id}
              to={`/stocktakes/${s._id}`}
              className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-indigo-300 hover:shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-700 bg-cyan-50 border border-cyan-200 px-2.5 py-0.5 rounded-md">
                    {s.stocktake_code}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      s.status === 'COMPLETED'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-indigo-50 text-indigo-700'
                    }`}
                  >
                    {s.status === 'COMPLETED' ? 'Đã chốt' : 'Đang kiểm kê'}
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-3 group-hover:text-indigo-700">{s.title}</h3>
                <p className="text-xs text-slate-500 mt-1">
                  Phạm vi:{' '}
                  <strong className="text-slate-700">
                    {s.scope_type === 'ALL'
                      ? 'Toàn công ty'
                      : s.scope_type === 'DEPARTMENT'
                        ? getPopulatedName(s.department_id)
                        : `Vị trí ${s.location_code}`}
                  </strong>
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span>
                  {formatDate(s.start_date)} → {formatDate(s.end_date)}
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-indigo-600">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Đối soát
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Mở đợt kiểm kê mới"
        subtitle="Tất cả tài sản tự do trong phạm vi sẽ được khóa kiểm kê. Tài sản đang vướng giao dịch khác sẽ tách sang danh sách theo dõi riêng."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tên đợt kiểm kê *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="VD: Kiểm kê định kỳ Quý 4/2026 — Khối Kỹ thuật"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phạm vi kiểm kê *</label>
            <select
              value={form.scope_type}
              onChange={(e) => setForm({ ...form, scope_type: e.target.value as 'ALL' | 'DEPARTMENT' | 'LOCATION' })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="ALL">Toàn công ty</option>
              <option value="DEPARTMENT">Theo phòng ban</option>
              <option value="LOCATION">Theo vị trí lưu trữ</option>
            </select>
          </div>

          {form.scope_type === 'DEPARTMENT' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Chọn phòng ban *</label>
              <select
                required
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="">-- Chọn phòng ban --</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {form.scope_type === 'LOCATION' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Chọn vị trí *</label>
              <select
                required
                value={form.location_code}
                onChange={(e) => setForm({ ...form, location_code: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
              >
                <option value="">-- Chọn vị trí --</option>
                {allLocations.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ngày bắt đầu *</label>
              <input
                type="date"
                required
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ngày kết thúc *</label>
              <input
                type="date"
                required
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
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
              {createMutation.isPending ? 'Đang khởi tạo...' : 'Bắt đầu kiểm kê'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
