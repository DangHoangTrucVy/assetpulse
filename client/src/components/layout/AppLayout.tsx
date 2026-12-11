import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Laptop,
  Package,
  Send,
  ArrowLeftRight,
  RotateCcw,
  Wrench,
  Trash2,
  AlertOctagon,
  Calculator,
  SlidersHorizontal,
  ClipboardCheck,
  FileBarChart2,
  Building2,
  Tags,
  Users,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_META } from '../../constants/enums';
import type { UserRole } from '../../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'Tổng quan',
    items: [
      {
        label: 'Tổng quan hệ thống',
        to: '/dashboard',
        icon: LayoutDashboard,
        roles: ['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Tài sản của tôi',
        to: '/my-assets',
        icon: Laptop,
        roles: ['EMPLOYEE', 'DEPT_MANAGER', 'ASSET_MANAGER'],
      },
      {
        label: 'Danh mục tài sản',
        to: '/assets',
        icon: Package,
        roles: ['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
    ],
  },
  {
    title: 'Vận hành vòng đời',
    items: [
      {
        label: 'Cấp phát tài sản',
        to: '/operations/allocations',
        icon: Send,
        roles: ['EMPLOYEE', 'DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Điều chuyển nội bộ',
        to: '/operations/transfers',
        icon: ArrowLeftRight,
        roles: ['EMPLOYEE', 'DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Thu hồi & Nghiệm thu',
        to: '/operations/returns',
        icon: RotateCcw,
        roles: ['EMPLOYEE', 'DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Báo hỏng & Bảo trì',
        to: '/operations/maintenances',
        icon: Wrench,
        roles: ['EMPLOYEE', 'DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Thanh lý tài sản',
        to: '/operations/disposals',
        icon: Trash2,
        roles: ['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Biên bản báo mất',
        to: '/operations/lost-reports',
        icon: AlertOctagon,
        roles: ['EMPLOYEE', 'DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
    ],
  },
  {
    title: 'Kế toán & Kiểm kê',
    items: [
      {
        label: 'Khấu hao theo kỳ',
        to: '/accounting/depreciations',
        icon: Calculator,
        roles: ['ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Điều chỉnh nguyên giá',
        to: '/accounting/adjustments',
        icon: SlidersHorizontal,
        roles: ['ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Kiểm kê đối soát',
        to: '/stocktakes',
        icon: ClipboardCheck,
        roles: ['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
      {
        label: 'Báo cáo & Nhật ký',
        to: '/reports',
        icon: FileBarChart2,
        roles: ['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN'],
      },
    ],
  },
  {
    title: 'Quản trị hệ thống',
    items: [
      {
        label: 'Phòng ban & Vị trí',
        to: '/admin/departments',
        icon: Building2,
        roles: ['SYSTEM_ADMIN'],
      },
      {
        label: 'Loại tài sản',
        to: '/admin/categories',
        icon: Tags,
        roles: ['SYSTEM_ADMIN'],
      },
      {
        label: 'Người dùng & Phân quyền',
        to: '/admin/users',
        icon: Users,
        roles: ['SYSTEM_ADMIN'],
      },
    ],
  },
];

export const AppLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!user) return null;

  const roleMeta = ROLE_META[user.role];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col bg-[#231D3D] text-[#D5D2EE]">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 h-16 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8DB9F0] to-[#5B6EC4] text-[#18132B] shadow-md shadow-[#8DB9F0]/20">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-tight text-white leading-none">AssetPulse</p>
            <p className="text-[10px] font-medium text-[#B7B2D6] mt-1">Quản lý tài sản cố định</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-[#B7B2D6] hover:bg-white/10 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((i) => i.roles.includes(user.role));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#9A94BE]">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={({ isActive }) =>
                        `group flex items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-all ${
                          isActive
                            ? 'bg-gradient-to-r from-[#49407E] to-[#5B6EC4] text-white shadow-sm'
                            : 'text-[#D5D2EE] hover:bg-white/10 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#F5BC9E]' : 'text-[#9A94BE] group-hover:text-[#8DB9F0]'}`} />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {isActive && <ChevronRight className="w-3.5 h-3.5 text-[#F5BC9E] shrink-0" />}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      {/* User Card */}
      <div className="p-3.5 border-t border-white/10 shrink-0">
        <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F5BC9E]/25 text-[#F5BC9E] font-bold text-xs">
              {user.full_name.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">{user.full_name}</p>
              <p className="text-[11px] text-[#B7B2D6] font-mono truncate">{user.employee_code}</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-md bg-[#8DB9F0]/20 px-2 py-0.5 text-[10px] font-semibold text-[#8DB9F0]">
              {roleMeta.label}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-[#D5D2EE] hover:bg-[#F5BC9E]/20 hover:text-[#F5BC9E] transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Đăng xuất
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F3F2FA]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">{renderNavContent()}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-72 max-w-[85vw] h-full">{renderNavContent()}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
              aria-label="Mở menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-slate-700">Phạm vi:</span>
              {user.role === 'SYSTEM_ADMIN' || user.role === 'ASSET_MANAGER' ? (
                <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                  Toàn hệ thống
                </span>
              ) : user.role === 'DEPT_MANAGER' ? (
                <span className="rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-700">
                  {user.department?.name || 'Phòng ban trực thuộc'}
                </span>
              ) : (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                  Cá nhân · {user.department?.code || 'Chưa phân phòng'}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-semibold ${roleMeta.className}`}>
              {roleMeta.label}
            </span>
            <div className="hidden md:block text-right">
              <p className="text-xs font-semibold text-slate-800 leading-tight">{user.full_name}</p>
              <p className="text-[11px] text-slate-500">{user.email}</p>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
