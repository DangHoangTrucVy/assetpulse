import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Filter, Eye, Download, ImageIcon } from 'lucide-react';
import { assetApi, adminApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { formatVND, getPopulatedName, downloadCSV, resolveImageUrl } from '../utils/format';
import { PageHeader, EmptyState, LoadingSpinner } from '../components/common/PageHeader';
import { OperationalStatusBadge } from '../components/common/OperationalStatusBadge';
import { LockStateBadge } from '../components/common/LockStateBadge';

export const AssetsListPage: React.FC = () => {
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [lockState, setLockState] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [page, setPage] = useState(1);

  const canCreate = user?.role === 'ASSET_MANAGER' || user?.role === 'SYSTEM_ADMIN';
  const canFilterDept = user?.role === 'ASSET_MANAGER' || user?.role === 'SYSTEM_ADMIN';

  const { data: categoriesRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => adminApi.listCategories(),
  });

  const { data: departmentsRes } = useQuery({
    queryKey: ['departments'],
    queryFn: () => adminApi.listDepartments(),
  });

  const { data: assetsRes, isLoading } = useQuery({
    queryKey: ['assets', { search, status, lockState, categoryId, departmentId, page }],
    queryFn: () =>
      assetApi.list({
        search: search || undefined,
        status: status || undefined,
        lock_state: lockState || undefined,
        category_id: categoryId || undefined,
        department_id: departmentId || undefined,
        page,
        limit: 15,
      }),
  });

  const assets = assetsRes?.data || [];
  const meta = assetsRes?.meta;

  const handleExportCSV = () => {
    downloadCSV(
      `assetpulse-assets-${new Date().toISOString().slice(0, 10)}.csv`,
      ['Mã TS', 'Tên tài sản', 'Số sê-ri', 'Danh mục', 'Phòng ban', 'Người giữ', 'Nguyên giá', 'Giá trị còn lại', 'Trạng thái', 'Khóa'],
      assets.map((a) => [
        a.asset_code,
        a.name,
        a.serial_number || '',
        getPopulatedName(a.category_id),
        getPopulatedName(a.department_id),
        getPopulatedName(a.assignee_id, 'Chưa giao'),
        a.financials.original_cost,
        a.financials.current_nbv,
        a.operational_status,
        a.lock_state,
      ])
    );
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Danh mục Tài sản Cố định"
        subtitle="Theo dõi trạng thái vận hành vật lý, khóa giao dịch nguyên tử và giá trị khấu hao còn lại"
        actions={
          <>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={assets.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Xuất CSV
            </button>
            {canCreate && (
              <Link
                to="/assets/new"
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="w-4 h-4" />
                Tiếp nhận tài sản mới
              </Link>
            )}
          </>
        }
      />

      {/* Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm theo mã tài sản, tên thiết bị, số sê-ri..."
              className="w-full rounded-xl border border-slate-200 pl-10 pr-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Tất cả trạng thái vật lý</option>
            <option value="AVAILABLE">Sẵn sàng cấp phát</option>
            <option value="IN_USE">Đang sử dụng</option>
            <option value="UNDER_MAINTENANCE">Đang bảo trì</option>
            <option value="DISPOSED">Đã thanh lý</option>
          </select>

          <select
            value={lockState}
            onChange={(e) => {
              setLockState(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Tất cả trạng thái khóa</option>
            <option value="UNLOCKED">Tự do (không khóa)</option>
            <option value="LOCKED_ALLOCATION">Khóa cấp phát</option>
            <option value="LOCKED_TRANSFER">Khóa vận hành</option>
            <option value="LOCKED_ADJUSTMENT">Khóa điều chỉnh giá</option>
            <option value="LOCKED_DISPOSAL">Khóa thanh lý / báo mất</option>
            <option value="LOCKED_STOCKTAKE">Khóa kiểm kê</option>
          </select>

          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Tất cả loại tài sản</option>
            {(categoriesRes?.data || []).map((c) => (
              <option key={c._id} value={c._id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>

        {canFilterDept && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="text-xs font-medium text-slate-500">Phòng ban:</span>
              <select
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs focus:border-indigo-500 focus:outline-none"
              >
                <option value="">Tất cả phòng ban</option>
                {(departmentsRes?.data || []).map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.code} — {d.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-slate-500">
              Hiển thị <strong className="text-slate-800">{assets.length}</strong> / {meta?.total ?? assets.length} tài sản
            </p>
          </div>
        )}
      </div>

      {/* Table */}
      {isLoading ? (
        <LoadingSpinner />
      ) : assets.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3.5">Mã TS & Thiết bị</th>
                  <th className="px-4 py-3.5">Phòng ban & Người giữ</th>
                  <th className="px-4 py-3.5 text-right">Nguyên giá / Giá trị còn lại</th>
                  <th className="px-4 py-3.5">Trạng thái vận hành</th>
                  <th className="px-4 py-3.5">Khóa giao dịch</th>
                  <th className="px-4 py-3.5 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {assets.map((asset) => (
                  <tr key={asset._id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <Link
                          to={`/assets/${asset._id}`}
                          className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center"
                        >
                          {asset.image_url ? (
                            <img
                              src={resolveImageUrl(asset.image_url)}
                              alt={asset.name}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-slate-300" />
                          )}
                        </Link>
                        <div className="min-w-0">
                          <Link
                            to={`/assets/${asset._id}`}
                            className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                          >
                            {asset.asset_code}
                          </Link>
                          <p className="font-semibold text-slate-900 mt-0.5 truncate max-w-[260px]">{asset.name}</p>
                          <p className="text-xs text-slate-500 font-mono truncate max-w-[260px]">
                            {asset.serial_number ? `Sê-ri: ${asset.serial_number}` : 'Chưa có số sê-ri'} · {getPopulatedName(asset.category_id)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-xs font-semibold text-slate-800">{getPopulatedName(asset.department_id)}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {asset.assignee_id ? getPopulatedName(asset.assignee_id) : <span className="italic text-slate-400">Tại kho ({asset.location_code || '—'})</span>}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums">
                      <p className="text-xs font-bold text-slate-900">{formatVND(asset.financials.current_nbv)}</p>
                      <p className="text-[11px] text-slate-400">Gốc: {formatVND(asset.financials.original_cost)}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <OperationalStatusBadge status={asset.operational_status} />
                    </td>
                    <td className="px-4 py-3.5">
                      <LockStateBadge lockState={asset.lock_state} lockedBy={asset.locked_by} />
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        to={`/assets/${asset._id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-600 hover:bg-indigo-50/40"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Hồ sơ
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-600">
              <span>
                Trang <strong>{meta.page}</strong> / {meta.totalPages} ({meta.total} tài sản)
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
                >
                  Trước
                </button>
                <button
                  type="button"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium hover:bg-slate-50 disabled:opacity-40"
                >
                  Sau
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
