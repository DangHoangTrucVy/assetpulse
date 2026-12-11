import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Edit3,
  Search,
  Mail,
  ShieldCheck,
  Users,
  UserCheck,
  Building2,
  Info,
} from 'lucide-react';
import { adminApi } from '../../api/services';
import { ROLE_META } from '../../constants/enums';
import { useToast } from '../../context/ToastContext';
import { extractApiError, getPopulatedId, getPopulatedName } from '../../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../../components/common/PageHeader';
import { Modal } from '../../components/common/Modal';
import type { UserRole, UserSummary } from '../../types';

const AVATAR_TONES: Record<UserRole, string> = {
  SYSTEM_ADMIN: 'bg-rose-100 text-rose-700',
  ASSET_MANAGER: 'bg-indigo-100 text-indigo-700',
  DEPT_MANAGER: 'bg-amber-100 text-amber-700',
  EMPLOYEE: 'bg-emerald-100 text-emerald-700',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const UsersAdminPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [filterTab, setFilterTab] = useState<'ALL' | 'MANAGERS' | 'EMPLOYEES'>('ALL');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<UserSummary | null>(null);
  const [form, setForm] = useState({
    employee_code: '',
    username: '',
    email: '',
    password: 'password123',
    full_name: '',
    role: 'DEPT_MANAGER' as UserRole,
    department_id: '',
    is_active: true,
  });

  const usersQuery = useQuery({ queryKey: ['users'], queryFn: () => adminApi.listUsers() });
  const deptsQuery = useQuery({ queryKey: ['departments'], queryFn: () => adminApi.listDepartments() });

  const openCreateManager = () => {
    setEditing(null);
    setForm({
      employee_code: '',
      username: '',
      email: '',
      password: 'password123',
      full_name: '',
      role: 'DEPT_MANAGER',
      department_id: '',
      is_active: true,
    });
    setModalOpen(true);
  };

  const openEdit = (u: UserSummary) => {
    setEditing(u);
    setForm({
      employee_code: u.employee_code,
      username: u.username || '',
      email: u.email || '',
      password: '',
      full_name: u.full_name,
      role: u.role || 'EMPLOYEE',
      department_id: getPopulatedId(u.department_id),
      is_active: u.is_active !== false,
    });
    setModalOpen(true);
  };

  const saveMutation = useMutation({
    mutationFn: () => {
      if (editing) {
        return adminApi.updateUser(editing._id, {
          full_name: form.full_name,
          username: form.username.trim() || undefined,
          role: form.role,
          department_id: form.department_id || null,
          is_active: form.is_active,
          password: form.password.trim() || undefined,
        });
      }
      return adminApi.createUser({
        employee_code: form.employee_code,
        username: form.username.trim() || undefined,
        email: form.email,
        password: form.password || 'password123',
        full_name: form.full_name,
        role: form.role,
        department_id: form.department_id || null,
      });
    },
    onSuccess: (r) => {
      toast.success(editing ? 'Cập nhật tài khoản thành công' : 'Tạo tài khoản quản lý thành công', r.message);
      if (r.warning) {
        toast.warning('Cảnh báo tài sản đang giữ', r.warning);
      }
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setModalOpen(false);
    },
    onError: (e) => toast.error('Thao tác thất bại', extractApiError(e)),
  });

  const allUsers = usersQuery.data?.data || [];
  const departments = deptsQuery.data?.data || [];

  const stats = useMemo(() => {
    const employees = allUsers.filter((u) => u.role === 'EMPLOYEE').length;
    const managers = allUsers.length - employees;
    const active = allUsers.filter((u) => u.is_active !== false).length;
    return { total: allUsers.length, managers, employees, active };
  }, [allUsers]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allUsers.filter((u) => {
      if (filterTab === 'MANAGERS' && u.role === 'EMPLOYEE') return false;
      if (filterTab === 'EMPLOYEES' && u.role !== 'EMPLOYEE') return false;
      if (deptFilter && getPopulatedId(u.department_id) !== deptFilter) return false;
      if (q) {
        const hay = `${u.employee_code} ${u.full_name} ${u.email || ''} ${u.username || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allUsers, filterTab, deptFilter, search]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Người dùng & Phân quyền"
        subtitle="Cấp tài khoản cho cấp Quản lý và quản trị tập trung toàn bộ tài khoản Nhân viên đăng ký bằng Gmail cá nhân"
        actions={
          <button
            type="button"
            onClick={openCreateManager}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Tạo tài khoản quản lý
          </button>
        }
      />

      {/* Compact Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Tổng tài khoản</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.total}</p>
            <p className="text-[11px] text-emerald-600 font-medium mt-0.5">{stats.active} đang hoạt động</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Cấp Quản lý & Quản trị</p>
            <p className="text-2xl font-extrabold text-indigo-700 mt-1 tabular-nums">{stats.managers}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Do Quản trị hệ thống cấp</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Nhân viên (Gmail cá nhân)</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{stats.employees}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Tự đăng ký & Quản trị kiểm soát</p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <Mail className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Unified Card: Toolbar + Clean Table */}
      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        {/* Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Segmented Tabs */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
            {[
              { key: 'ALL', label: `Tất cả (${stats.total})` },
              { key: 'MANAGERS', label: `Cấp quản lý (${stats.managers})` },
              { key: 'EMPLOYEES', label: `Nhân viên (${stats.employees})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilterTab(t.key as typeof filterTab)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                  filterTab === t.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search & Department Filter */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên, mã NV, Gmail..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-3 py-1.5 text-xs focus:bg-white focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-700 focus:bg-white focus:border-indigo-500 focus:outline-none"
            >
              <option value="">Tất cả phòng ban</option>
              {departments.map((d) => (
                <option key={d._id} value={d._id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Subtle Policy Note */}
        <div className="px-5 py-2.5 bg-slate-50/70 border-b border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
          <Info className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <span>
            Nhân viên tự đăng ký bằng <strong>Gmail cá nhân (@gmail.com)</strong> và mật khẩu riêng; Quản trị hệ thống cấp tài khoản cho cấp Quản lý và toàn quyền quản trị mọi tài khoản tại bảng này.
          </span>
        </div>

        {/* Table */}
        {usersQuery.isLoading ? (
          <LoadingSpinner />
        ) : filteredUsers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="Không tìm thấy tài khoản phù hợp"
              description="Thử thay đổi từ khóa tìm kiếm hoặc bộ lọc phòng ban."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-white text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5 whitespace-nowrap">Nhân sự</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Tài khoản đăng nhập</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Vai trò & Đơn vị</th>
                  <th className="px-5 py-3.5 whitespace-nowrap">Trạng thái</th>
                  <th className="px-5 py-3.5 whitespace-nowrap text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredUsers.map((u) => {
                  const roleKey = (u.role || 'EMPLOYEE') as UserRole;
                  const rMeta = ROLE_META[roleKey];
                  const isSelfReg = u.registration_source === 'SELF_REGISTERED';
                  const isActive = u.is_active !== false;

                  return (
                    <tr key={u._id} className="hover:bg-slate-50/80 transition-colors">
                      {/* Column 1: Avatar + Name + Employee Code */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3.5">
                          <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${AVATAR_TONES[roleKey]}`}
                          >
                            {getInitials(u.full_name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate max-w-[240px]">
                              {u.full_name}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[11px] font-semibold text-indigo-600 tabular-nums">
                                {u.employee_code}
                              </span>
                              <span className="text-slate-300">•</span>
                              {isSelfReg ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 whitespace-nowrap">
                                  <Mail className="w-3 h-3" />
                                  Tự đăng ký Gmail
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 whitespace-nowrap">
                                  <UserCheck className="w-3 h-3" />
                                  Quản trị cấp
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Column 2: Login Credentials (username + email) */}
                      <td className="px-5 py-4">
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {u.email || '—'}
                          </p>
                          <p className="text-[11px] text-slate-500 whitespace-nowrap">
                            {u.username ? (
                              <>
                                Tên đăng nhập: <span className="font-medium text-slate-700">@{u.username}</span>
                              </>
                            ) : (
                              <span className="italic text-slate-400">Đăng nhập bằng email</span>
                            )}
                          </p>
                        </div>
                      </td>

                      {/* Column 3: Role Pill + Department */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col items-start gap-1.5">
                          {rMeta && (
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${rMeta.className}`}
                            >
                              {rMeta.label}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-xs text-slate-600 whitespace-nowrap">
                            <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            {getPopulatedName(u.department_id, 'Chưa phân phòng')}
                          </span>
                        </div>
                      </td>

                      {/* Column 4: Status (never wraps!) */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${
                            isActive
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-rose-500'}`}
                          />
                          {isActive ? 'Hoạt động' : 'Đã khóa'}
                        </span>
                      </td>

                      {/* Column 5: Actions */}
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEdit(u)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Quản lý
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Quản lý tài khoản ${editing.employee_code}` : 'Tạo tài khoản cấp Quản lý'}
        subtitle={
          editing
            ? `Email: ${editing.email}`
            : 'Dành cho Quản trị hệ thống cấp tài khoản cho cấp Quản lý. Nhân viên tự đăng ký bằng Gmail cá nhân.'
        }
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
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mã nhân sự *</label>
              <input
                type="text"
                required
                disabled={Boolean(editing)}
                value={form.employee_code}
                onChange={(e) => setForm({ ...form, employee_code: e.target.value.toUpperCase() })}
                placeholder="MGR-001"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm uppercase disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Tên đăng nhập</label>
              <input
                type="text"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="quanly.nhansu"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Email / Gmail *</label>
              <input
                type="email"
                required
                disabled={Boolean(editing)}
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="quanly@gmail.com"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Họ và tên *</label>
              <input
                type="text"
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {editing ? 'Đặt lại mật khẩu mới (để trống nếu không đổi)' : 'Mật khẩu khởi tạo *'}
            </label>
            <input
              type="password"
              required={!editing}
              minLength={editing && !form.password ? undefined : 6}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={editing ? 'Nhập mật khẩu mới (tối thiểu 6 ký tự)...' : 'Tối thiểu 6 ký tự'}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Vai trò *</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
              >
                {editing && <option value="EMPLOYEE">Nhân viên</option>}
                <option value="DEPT_MANAGER">Trưởng phòng</option>
                <option value="ASSET_MANAGER">Quản lý tài sản</option>
                <option value="SYSTEM_ADMIN">Quản trị hệ thống</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phòng ban trực thuộc</label>
              <select
                value={form.department_id}
                onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm"
              >
                <option value="">-- Chưa phân phòng --</option>
                {departments.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {editing && (
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
              Tài khoản đang hoạt động (khóa tài khoản sẽ cảnh báo nếu còn tài sản đang sử dụng)
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              {saveMutation.isPending ? 'Đang lưu...' : editing ? 'Lưu thay đổi' : 'Tạo tài khoản quản lý'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
