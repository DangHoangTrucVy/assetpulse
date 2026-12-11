import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Package,
  Coins,
  Clock,
  Wrench,
  ArrowUpRight,
  Send,
  ArrowLeftRight,
  Trash2,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from 'recharts';
import { reportApi } from '../api/services';
import { OPERATIONAL_STATUS_META } from '../constants/enums';
import { formatCompactVND, formatVND } from '../utils/format';
import { PageHeader, LoadingSpinner } from '../components/common/PageHeader';
import { useAuth } from '../context/AuthContext';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => reportApi.getSummary(),
  });

  if (isLoading) return <LoadingSpinner label="Đang tổng hợp dữ liệu tổng quan..." />;

  const summary = data?.data;
  if (error || !summary) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        Không thể tải dữ liệu tổng quan. Vui lòng kiểm tra kết nối máy chủ.
      </div>
    );
  }

  const availableCount = summary.status_breakdown.find((s) => s._id === 'AVAILABLE')?.count || 0;
  const maintenanceCount = summary.status_breakdown.find((s) => s._id === 'UNDER_MAINTENANCE')?.count || 0;
  const totalPending =
    summary.pending_tickets.allocations +
    summary.pending_tickets.transfers +
    summary.pending_tickets.disposals +
    summary.pending_tickets.adjustments;

  const pieData = summary.status_breakdown.map((item) => ({
    name: OPERATIONAL_STATUS_META[item._id]?.label || item._id,
    value: item.count,
    color: OPERATIONAL_STATUS_META[item._id]?.chartColor || '#64748b',
  }));

  const barData = summary.department_valuation.map((d) => ({
    name: d.department_code || 'Khác',
    fullName: d.department_name || 'Chưa phân phòng',
    'Nguyên giá': d.total_original_cost,
    'Giá trị còn lại': d.total_nbv,
  }));

  const pendingCards = [
    {
      label: 'Phiếu Cấp phát chờ xử lý',
      count: summary.pending_tickets.allocations,
      to: '/operations/allocations',
      icon: Send,
      color: 'text-purple-600 bg-purple-50',
    },
    {
      label: 'Điều chuyển đang chạy / Tranh chấp',
      count: summary.pending_tickets.transfers,
      to: '/operations/transfers',
      icon: ArrowLeftRight,
      color: 'text-sky-600 bg-sky-50',
    },
    {
      label: 'Đề xuất Thanh lý chờ duyệt',
      count: summary.pending_tickets.disposals,
      to: '/operations/disposals',
      icon: Trash2,
      color: 'text-rose-600 bg-rose-50',
    },
    {
      label: 'Điều chỉnh nguyên giá chờ duyệt',
      count: summary.pending_tickets.adjustments,
      to: '/accounting/adjustments',
      icon: SlidersHorizontal,
      color: 'text-indigo-600 bg-indigo-50',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan hệ thống"
        subtitle={
          user?.role === 'DEPT_MANAGER'
            ? `Dữ liệu tổng hợp trong phạm vi ${user.department?.name || 'phòng ban của bạn'}`
            : 'Bức tranh toàn cảnh tài sản cố định, giá trị khấu hao và chứng từ cần xử lý trên toàn hệ thống'
        }
        actions={
          <Link
            to="/assets"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
          >
            Xem danh mục tài sản
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        }
      />

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng tài sản quản lý</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">{summary.totals.total_assets}</p>
          <p className="mt-1.5 text-xs text-emerald-700 font-medium">
            {availableCount} tài sản đang sẵn sàng cấp phát
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Tổng giá trị còn lại</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Coins className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-2xl font-extrabold text-slate-900 font-mono tabular-nums">
            {formatCompactVND(summary.totals.total_nbv)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Nguyên giá: <span className="font-semibold text-slate-700">{formatVND(summary.totals.total_original_cost)}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Chứng từ cần xử lý</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">{totalPending}</p>
          <p className="mt-1.5 text-xs text-amber-700 font-medium">
            Phiếu đang chờ duyệt / bàn giao / đối soát
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">Đang bảo trì & Khấu hao</span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          <p className="mt-3 text-3xl font-extrabold text-slate-900 tabular-nums">{maintenanceCount}</p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            KH lũy kế: <span className="font-semibold text-slate-700">{formatVND(summary.totals.total_accumulated_dep)}</span>
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-bold text-slate-900">Cơ cấu Tài sản theo Trạng thái</h2>
          <p className="text-xs text-slate-500 mt-0.5">Phân bố trạng thái vận hành vật lý hiện tại</p>
          <div className="h-64 mt-4">
            {pieData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Chưa có tài sản</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={3}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => [`${val} tài sản`, 'Số lượng']} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-bold text-slate-900">Giá trị tài sản theo phòng ban</h2>
          <p className="text-xs text-slate-500 mt-0.5">So sánh tổng nguyên giá và giá trị còn lại</p>
          <div className="h-64 mt-4">
            {barData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">Chưa có dữ liệu phòng ban</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tickFormatter={(v) => formatCompactVND(v)} tick={{ fontSize: 11, fill: '#64748b' }} width={76} />
                  <Tooltip formatter={(val: number) => formatVND(val)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Nguyên giá" fill="#8DB9F0" radius={[6, 6, 0, 0]} maxBarSize={42} />
                  <Bar dataKey="Giá trị còn lại" fill="#F5BC9E" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* Pending Tasks */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Việc cần xử lý ngay</h2>
            <p className="text-xs text-slate-500 mt-0.5">Truy cập nhanh tới các hàng đợi chứng từ đang mở</p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {pendingCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.to}
                to={card.to}
                className="group flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:border-indigo-300 hover:bg-indigo-50/30 transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-2xl font-extrabold text-slate-900 tabular-nums leading-none">{card.count}</p>
                    <p className="text-xs text-slate-500 mt-1 truncate">{card.label}</p>
                  </div>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-600 shrink-0" />
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
};
