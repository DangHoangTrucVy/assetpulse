import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, MapPin, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { extractApiError, getPopulatedId, getPopulatedName } from '../../utils/format';
import { PageHeader, LoadingSpinner } from '../../components/common/PageHeader';
import { Modal } from '../../components/common/Modal';
import type { Department, LocationItem } from '../../types';

export const DepartmentsAdminPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Department | null>(null);
  const [form, setForm] = useState<{
    code: string;
    name: string;
    manager_id: string;
    is_active: boolean;
    locations: LocationItem[];
  }>({
    code: '',
    name: '',
    manager_id: '',
    is_active: true,
    locations: [],
  });

  const deptsQuery = useQuery({ queryKey: ['departments'], queryFn: () => adminApi.listDepartments() });
  const usersQuery = useQuery({ queryKey: ['users'], queryFn: () => adminApi.listUsers() });

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', manager_id: '', is_active: true, locations: [{ code: '', name: '' }] });
    setModalOpen(true);
  };

  const openEdit = (d: Department) => {
    setEditing(d);
    setForm({
      code: d.code,
      name: d.name,
      manager_id: getPopulatedId(d.manager_id),
      is_active: d.is_active !== false,
      locations: d.locations?.length ? d.locations : [],
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      const cleanLocations = form.locations.filter((l) => l.code.trim() && l.name.trim());
      if (editing) {
        return adminApi.updateDepartment(editing._id, {
          name: form.name,
          manager_id: form.manager_id || null,
          locations: cleanLocations,
          is_active: form.is_active,
        });
      }
      return adminApi.createDepartment({
        code: form.code,
        name: form.name,
        manager_id: form.manager_id || null,
        locations: cleanLocations,
      });
    },
    onSuccess: (r) => {
      toast.success(editing ? 'Cập nhật phòng ban thành công' : 'Tạo phòng ban thành công', r.message);
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      setModalOpen(false);
    },
    onError: (e) => toast.error('Thao tác thất bại', extractApiError(e)),
  });

  const depts = deptsQuery.data?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản trị phòng ban & Vị trí lưu trữ"
        subtitle="Thiết lập cơ cấu đơn vị, trưởng phòng quản lý và các mã kho/vị trí vật lý"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Thêm phòng ban
          </button>
        }
      />

      {deptsQuery.isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {depts.map((d) => (
            <div key={d._id} className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                      {d.code}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        d.is_active !== false ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {d.is_active !== false ? 'Hoạt động' : 'Vô hiệu hóa'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1.5">{d.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Trưởng phòng: <strong className="text-slate-700">{getPopulatedName(d.manager_id, 'Chưa gán')}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openEdit(d)}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-400 uppercase mb-1.5">
                  Vị trí lưu trữ ({d.locations?.length || 0})
                </p>
                <div className="space-y-1">
                  {(d.locations || []).map((loc) => (
                    <div key={loc.code} className="flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono font-semibold text-slate-800">{loc.code}</span>
                      <span>— {loc.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật Phòng ban ${editing.code}` : 'Tạo Phòng ban mới'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mã phòng ban *</label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="VD: DEPT-MKT"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono uppercase disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tên phòng ban *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Trưởng phòng</label>
            <select
              value={form.manager_id}
              onChange={(e) => setForm({ ...form, manager_id: e.target.value })}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
            >
              <option value="">-- Chưa chỉ định --</option>
              {(usersQuery.data?.data || []).map((u) => (
                <option key={u._id} value={u._id}>
                  {u.employee_code} — {u.full_name} ({u.role})
                </option>
              ))}
            </select>
          </div>

          {editing && (
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Phòng ban đang hoạt động (bỏ tích để vô hiệu hóa — bị chặn nếu còn tài sản/nhân sự)
            </label>
          )}

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">Danh sách vị trí lưu trữ</label>
              <button
                type="button"
                onClick={() => setForm({ ...form, locations: [...form.locations, { code: '', name: '' }] })}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                + Thêm vị trí
              </button>
            </div>
            {form.locations.map((loc, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  type="text"
                  placeholder="Mã (VD: LOC-MKT-01)"
                  value={loc.code}
                  onChange={(e) => {
                    const next = [...form.locations];
                    next[idx] = { ...next[idx], code: e.target.value.toUpperCase() };
                    setForm({ ...form, locations: next });
                  }}
                  className="w-36 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
                <input
                  type="text"
                  placeholder="Tên vị trí"
                  value={loc.name}
                  onChange={(e) => {
                    const next = [...form.locations];
                    next[idx] = { ...next[idx], name: e.target.value };
                    setForm({ ...form, locations: next });
                  }}
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, locations: form.locations.filter((_, i) => i !== idx) })}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm">
              Hủy
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {saveMutation.isPending ? 'Đang lưu...' : 'Lưu phòng ban'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
