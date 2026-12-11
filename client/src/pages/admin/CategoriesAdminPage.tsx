import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3 } from 'lucide-react';
import { adminApi } from '../../api/services';
import { useToast } from '../../context/ToastContext';
import { extractApiError } from '../../utils/format';
import { PageHeader, LoadingSpinner } from '../../components/common/PageHeader';
import { Modal } from '../../components/common/Modal';
import type { AssetCategory } from '../../types';

export const CategoriesAdminPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AssetCategory | null>(null);
  const [form, setForm] = useState({ code: '', name: '', default_useful_life_months: 36, description: '' });

  const { data: res, isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => adminApi.listCategories(),
  });

  const openCreate = () => {
    setEditing(null);
    setForm({ code: '', name: '', default_useful_life_months: 36, description: '' });
    setModalOpen(true);
  };

  const openEdit = (c: AssetCategory) => {
    setEditing(c);
    setForm({
      code: c.code,
      name: c.name,
      default_useful_life_months: c.default_useful_life_months,
      description: c.description || '',
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (editing) {
        return adminApi.updateCategory(editing._id, {
          name: form.name,
          default_useful_life_months: Number(form.default_useful_life_months),
          description: form.description,
        });
      }
      return adminApi.createCategory({
        code: form.code,
        name: form.name,
        default_useful_life_months: Number(form.default_useful_life_months),
        description: form.description,
      });
    },
    onSuccess: (r) => {
      toast.success(editing ? 'Cập nhật loại tài sản thành công' : 'Tạo loại tài sản thành công', r.message);
      queryClient.invalidateQueries({ queryKey: ['categories'] });
      setModalOpen(false);
    },
    onError: (e) => toast.error('Thao tác thất bại', extractApiError(e)),
  });

  const categories = res?.data || [];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Quản trị danh mục loại tài sản"
        subtitle="Thiết lập phân loại tài sản và khung thời gian khấu hao mặc định theo quy định kế toán"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            Thêm danh mục
          </button>
        }
      />

      {isLoading ? (
        <LoadingSpinner />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="px-5 py-3.5">Mã loại</th>
                <th className="px-5 py-3.5">Tên danh mục</th>
                <th className="px-5 py-3.5 text-right">Khung khấu hao mặc định</th>
                <th className="px-5 py-3.5">Mô tả</th>
                <th className="px-5 py-3.5 text-right">Sửa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {categories.map((c) => (
                <tr key={c._id} className="hover:bg-slate-50/60">
                  <td className="px-5 py-3.5 font-mono text-xs font-bold text-indigo-700">{c.code}</td>
                  <td className="px-5 py-3.5 font-semibold text-slate-900">{c.name}</td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs font-semibold text-slate-700">
                    {c.default_useful_life_months} tháng
                  </td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{c.description || '—'}</td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Cập nhật Danh mục ${editing.code}` : 'Tạo Loại Tài sản mới'}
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
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mã loại *</label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="VD: CAT-PRN"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono uppercase disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Khung khấu hao (Tháng) *</label>
              <input
                type="number"
                required
                min={1}
                value={form.default_useful_life_months}
                onChange={(e) => setForm({ ...form, default_useful_life_months: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tên danh mục *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mô tả</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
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
              {saveMutation.isPending ? 'Đang lưu...' : 'Lưu danh mục'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
