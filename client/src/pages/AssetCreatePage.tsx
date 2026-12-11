import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Save, Calculator } from 'lucide-react';
import { adminApi, assetApi } from '../api/services';
import { useToast } from '../context/ToastContext';
import { extractApiError, formatVND } from '../utils/format';
import { PageHeader } from '../components/common/PageHeader';
import { AssetImageUploader } from '../components/common/AssetImageUploader';

export const AssetCreatePage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    asset_code: `AST-2026-${Math.floor(1000 + Math.random() * 9000)}`,
    name: '',
    category_id: '',
    serial_number: '',
    department_id: '',
    location_code: '',
    original_cost: 25000000,
    salvage_value: 0,
    purchase_date: today,
    depreciation_start_date: today,
    useful_life_months: 36,
    image_url: '',
    notes: '',
  });

  const { data: categoriesRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => adminApi.listCategories(),
  });
  const { data: departmentsRes } = useQuery({
    queryKey: ['departments'],
    queryFn: () => adminApi.listDepartments(),
  });

  const categories = categoriesRes?.data || [];
  const departments = (departmentsRes?.data || []).filter((d) => d.is_active !== false);

  const selectedDept = useMemo(
    () => departments.find((d) => d._id === form.department_id),
    [departments, form.department_id]
  );

  const monthlyDep = useMemo(() => {
    const cost = Number(form.original_cost) || 0;
    const salvage = Number(form.salvage_value) || 0;
    const months = Number(form.useful_life_months) || 1;
    if (cost <= salvage || months <= 0) return 0;
    return (cost - salvage) / months;
  }, [form.original_cost, form.salvage_value, form.useful_life_months]);

  const mutation = useMutation({
    mutationFn: () =>
      assetApi.create({
        ...form,
        original_cost: Number(form.original_cost),
        salvage_value: Number(form.salvage_value),
        useful_life_months: Number(form.useful_life_months),
        serial_number: form.serial_number.trim() || undefined,
        location_code: form.location_code || undefined,
        image_url: form.image_url.trim() || '',
      }),
    onSuccess: (res) => {
      toast.success('Tiếp nhận tài sản thành công', `Đã tạo hồ sơ ${res.data.asset_code} ở trạng thái sẵn sàng cấp phát`);
      queryClient.invalidateQueries({ queryKey: ['assets'] });
      navigate(`/assets/${res.data._id}`);
    },
    onError: (err) => {
      toast.error('Không thể tạo tài sản', extractApiError(err));
    },
  });

  const handleCategoryChange = (catId: string) => {
    const cat = categories.find((c) => c._id === catId);
    setForm((prev) => ({
      ...prev,
      category_id: catId,
      useful_life_months: cat?.default_useful_life_months || prev.useful_life_months,
    }));
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div>
        <Link
          to="/assets"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 mb-3"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Quay lại danh mục tài sản
        </Link>
        <PageHeader
          title="Tiếp nhận hồ sơ tài sản mới"
          subtitle="Tài sản sau khi khởi tạo sẽ sẵn sàng cấp phát và tự động lưu vào nhật ký kiểm toán"
        />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-5"
      >
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">1. Thông tin định danh & Vị trí</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Mã tài sản <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.asset_code}
                onChange={(e) => setForm({ ...form, asset_code: e.target.value.toUpperCase() })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Số sê-ri (duy nhất)</label>
              <input
                type="text"
                value={form.serial_number}
                onChange={(e) => setForm({ ...form, serial_number: e.target.value })}
                placeholder="VD: C02M3PRO999"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tên tài sản cố định <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="VD: MacBook Pro 16 M3 Max 36GB/1TB"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Loại tài sản <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={form.category_id}
                onChange={(e) => handleCategoryChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- Chọn danh mục --</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.code} — {c.name} ({c.default_useful_life_months} tháng)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Phòng ban quản lý <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value, location_code: '' })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- Chọn phòng ban --</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Vị trí lưu trữ</label>
              <select
                value={form.location_code}
                onChange={(e) => setForm({ ...form, location_code: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- Chọn vị trí kho/phòng --</option>
                {(selectedDept?.locations || []).map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.code} — {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100">
            <AssetImageUploader
              value={form.image_url}
              onChange={(nextUrl) => setForm((prev) => ({ ...prev, image_url: nextUrl }))}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
            2. Thông số Tài chính & Khấu hao (Đường thẳng)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nguyên giá (VNĐ) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                value={form.original_cost}
                onChange={(e) => setForm({ ...form, original_cost: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Giá trị thu hồi ước tính (VNĐ)</label>
              <input
                type="number"
                min={0}
                value={form.salvage_value}
                onChange={(e) => setForm({ ...form, salvage_value: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Thời gian khấu hao (Tháng) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                required
                min={1}
                value={form.useful_life_months}
                onChange={(e) => setForm({ ...form, useful_life_months: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono tabular-nums focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ngày mua <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={form.purchase_date}
                onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ngày bắt đầu khấu hao <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={form.depreciation_start_date}
                onChange={(e) => setForm({ ...form, depreciation_start_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 flex flex-col justify-center">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
                <Calculator className="w-3.5 h-3.5" />
                Khấu hao dự kiến / tháng
              </div>
              <p className="font-mono text-base font-extrabold text-indigo-950 mt-0.5 tabular-nums">
                {formatVND(monthlyDep)}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">Ghi chú bổ sung</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Thông số cấu hình, nhà cung cấp, bảo hành..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <Link
            to="/assets"
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Hủy
          </Link>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            {mutation.isPending ? 'Đang lưu...' : 'Lưu hồ sơ tài sản'}
          </button>
        </div>
      </form>
    </div>
  );
};
