import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowRight,
  Package,
  ArrowLeftRight,
  Wrench,
  Calculator,
  ClipboardCheck,
  FileBarChart2,
  CheckCircle2,
  Building2,
  UserCheck,
  Users,
  Laptop,
  LogIn,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

/**
 * Component tạo hiệu ứng hiện dần mượt mà khi cuộn tới vùng hiển thị
 */
const Reveal: React.FC<{
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}> = ({ children, delayMs = 0, className = '' }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.unobserve(el);
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-out will-change-transform ${
        visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-6 scale-[0.98]'
      } ${className}`}
    >
      {children}
    </div>
  );
};

const PREVIEW_ASSETS = [
  {
    code: 'AST-2026-0001',
    name: 'MacBook Pro 14 M3 Pro',
    dept: 'Phòng Công nghệ Thông tin',
    status: 'Đang sử dụng',
    statusCls: 'bg-[#8DB9F0]/30 text-[#243B6B]',
    note: 'Đã bàn giao cho nhân viên',
  },
  {
    code: 'AST-2026-0002',
    name: 'Màn hình Dell UltraSharp 27" 4K',
    dept: 'Kho thiết bị IT - Tầng 3',
    status: 'Sẵn sàng cấp phát',
    statusCls: 'bg-emerald-100 text-emerald-800',
    note: 'Lưu trữ tại kho',
  },
  {
    code: 'AST-2026-0003',
    name: 'ThinkPad X1 Carbon Gen 11',
    dept: 'Phòng Hành chính Nhân sự',
    status: 'Đang bảo trì',
    statusCls: 'bg-[#F5BC9E]/45 text-[#7A3B1E]',
    note: 'Đang theo dõi sửa chữa',
  },
];

const CAPABILITIES = [
  {
    icon: Package,
    color: 'bg-[#8DB9F0]/25 text-[#2D2650]',
    barColor: 'from-[#8DB9F0] to-[#5B6EC4]',
    title: 'Quản lý hồ sơ & hình ảnh tài sản',
    desc: 'Lưu trữ thông tin từng thiết bị gồm mã tài sản, số sê-ri, hình ảnh thực tế, phòng ban quản lý, vị trí lưu trữ và giá trị tài chính.',
  },
  {
    icon: ArrowLeftRight,
    color: 'bg-[#E9E8F6] text-[#49407E]',
    barColor: 'from-[#49407E] to-[#8DB9F0]',
    title: 'Cấp phát & điều chuyển nội bộ',
    desc: 'Lập phiếu yêu cầu cấp phát, phê duyệt điều chuyển giữa các phòng ban, xác nhận bàn giao thực tế và ghi nhận sai lệch nếu có.',
  },
  {
    icon: Wrench,
    color: 'bg-[#F5BC9E]/35 text-[#7C3F21]',
    barColor: 'from-[#F5BC9E] to-[#E59872]',
    title: 'Thu hồi & bảo trì thiết bị',
    desc: 'Tiếp nhận báo hỏng từ nhân viên, theo dõi quá trình sửa chữa, chi phí bảo trì và nghiệm thu thiết bị khi thu hồi về kho.',
  },
  {
    icon: Calculator,
    color: 'bg-[#8DB9F0]/25 text-[#2D2650]',
    barColor: 'from-[#8DB9F0] to-[#F5BC9E]',
    title: 'Tính khấu hao & điều chỉnh giá',
    desc: 'Tính khấu hao định kỳ theo tháng, chốt sổ khấu hao và lập phiếu điều chỉnh khi tài sản được nâng cấp hoặc thay đổi thời gian khấu hao.',
  },
  {
    icon: ClipboardCheck,
    color: 'bg-[#E9E8F6] text-[#49407E]',
    barColor: 'from-[#5B6EC4] to-[#8DB9F0]',
    title: 'Kiểm kê tài sản định kỳ',
    desc: 'Mở đợt kiểm kê theo toàn công ty, phòng ban hoặc vị trí kho; đối chiếu thực tế và ghi nhận tình trạng khớp, sai vị trí, hư hỏng hoặc thất lạc.',
  },
  {
    icon: FileBarChart2,
    color: 'bg-[#F5BC9E]/35 text-[#7C3F21]',
    barColor: 'from-[#F5BC9E] to-[#49407E]',
    title: 'Báo cáo & lịch sử thay đổi',
    desc: 'Tổng hợp số lượng, giá trị tài sản theo từng phòng ban, xuất dữ liệu bảng tính và tra cứu toàn bộ lịch sử biến động của từng thiết bị.',
  },
];

const LIFECYCLE_STEPS = [
  {
    step: '01',
    icon: Package,
    title: 'Tiếp nhận tài sản',
    desc: 'Tạo hồ sơ thiết bị mới, tải hình ảnh thực tế, nhập nguyên giá và thời gian khấu hao.',
  },
  {
    step: '02',
    icon: Laptop,
    title: 'Cấp phát sử dụng',
    desc: 'Phê duyệt yêu cầu, bàn giao thiết bị cho nhân viên và xác nhận tình trạng lúc nhận.',
  },
  {
    step: '03',
    icon: ArrowLeftRight,
    title: 'Điều chuyển & Bảo trì',
    desc: 'Luân chuyển thiết bị giữa các phòng ban hoặc gửi sửa chữa khi phát sinh hư hỏng.',
  },
  {
    step: '04',
    icon: Calculator,
    title: 'Khấu hao & Kiểm kê',
    desc: 'Trích khấu hao định kỳ theo tháng và kiểm kê đối chiếu tài sản thực tế tại các đơn vị.',
  },
  {
    step: '05',
    icon: Trash2,
    title: 'Thu hồi hoặc Thanh lý',
    desc: 'Thu hồi thiết bị về kho khi không còn sử dụng hoặc làm thủ tục thanh lý khi hết hạn dùng.',
  },
];

const ROLES = [
  {
    title: 'Quản trị hệ thống',
    badge: 'Quản trị chung',
    badgeCls: 'bg-[#F5BC9E]/35 text-[#7A3B1E] border-[#F5BC9E]',
    iconBg: 'bg-[#F5BC9E]/30 text-[#7A3B1E]',
    icon: ShieldCheck,
    items: [
      'Quản lý tài khoản Quản lý, Nhân viên và phân quyền sử dụng',
      'Thiết lập danh mục phòng ban, vị trí kho và loại tài sản',
      'Phê duyệt các phiếu thanh lý và điều chỉnh nguyên giá tài sản',
    ],
  },
  {
    title: 'Quản lý tài sản',
    badge: 'Nghiệp vụ tài sản',
    badgeCls: 'bg-[#8DB9F0]/25 text-[#243B6B] border-[#8DB9F0]/60',
    iconBg: 'bg-[#8DB9F0]/25 text-[#243B6B]',
    icon: UserCheck,
    items: [
      'Thêm mới hồ sơ, hình ảnh thiết bị và quản lý kho tài sản',
      'Thực hiện cấp phát, điều chuyển, thu hồi và theo dõi bảo trì',
      'Chạy bảng tính khấu hao theo kỳ và quản lý các đợt kiểm kê',
    ],
  },
  {
    title: 'Trưởng phòng',
    badge: 'Quản lý đơn vị',
    badgeCls: 'bg-[#E9E8F6] text-[#49407E] border-[#C9C6EA]',
    iconBg: 'bg-[#E9E8F6] text-[#49407E]',
    icon: Building2,
    items: [
      'Xem danh sách và giá trị tài sản đang thuộc phòng ban mình',
      'Duyệt yêu cầu cấp phát và điều chuyển thiết bị của phòng',
      'Tham gia kiểm kê thực tế và đề xuất thanh lý thiết bị hư hỏng',
    ],
  },
  {
    title: 'Nhân viên',
    badge: 'Người sử dụng',
    badgeCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    iconBg: 'bg-emerald-50 text-emerald-700',
    icon: Users,
    items: [
      'Đăng ký và đăng nhập bằng tài khoản Gmail cá nhân',
      'Xem danh sách thiết bị đang được bàn giao và xác nhận nhận máy',
      'Gửi yêu cầu cấp phát, trả thiết bị, báo hỏng hoặc lập biên bản mất',
    ],
  },
];

export const LandingPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const appHome = user?.role === 'EMPLOYEE' ? '/my-assets' : '/dashboard';

  const [scrollProgress, setScrollProgress] = useState(0);
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);
  const [activeStepIdx, setActiveStepIdx] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Nhẹ nhàng luân chuyển điểm nhấn giữa 3 thẻ thiết bị minh họa ở Hero
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActivePreviewIdx((prev) => (prev + 1) % PREVIEW_ASSETS.length);
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="min-h-screen bg-[#F3F2FA] text-[#1E1936] flex flex-col">
      {/* Sticky Header + Reading Progress Bar */}
      <header className="sticky top-0 z-40 border-b border-white/60 bg-white/75 backdrop-blur-xl">
        <div
          className="h-[2.5px] bg-gradient-to-r from-[#8DB9F0] via-[#49407E] to-[#F5BC9E] transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="group flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#49407E] to-[#6B8DE3] text-white shadow-md shadow-[#49407E]/25 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-base font-extrabold tracking-tight text-[#1E1936] leading-none">AssetPulse</p>
              <p className="text-[11px] text-[#5B5480] mt-0.5">Hệ thống quản lý tài sản cố định</p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1.5 rounded-full bg-[#E9E8F6]/80 border border-white/80 px-2 py-1 text-xs font-semibold text-[#49407E]">
            <a href="#chuc-nang" className="rounded-full px-3.5 py-1.5 hover:bg-white hover:shadow-sm transition-all">
              Chức năng chính
            </a>
            <a href="#vong-doi" className="rounded-full px-3.5 py-1.5 hover:bg-white hover:shadow-sm transition-all">
              Vòng đời tài sản
            </a>
            <a href="#vai-tro" className="rounded-full px-3.5 py-1.5 hover:bg-white hover:shadow-sm transition-all">
              Đối tượng sử dụng
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link
                to={appHome}
                className="group inline-flex items-center gap-1.5 rounded-full bg-[#49407E] px-5 py-2 text-sm font-semibold text-white shadow-md shadow-[#49407E]/20 hover:bg-[#3B3368] active:scale-[0.98] transition-all"
              >
                Vào hệ thống
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            ) : (
              <>
                <Link
                  to="/register"
                  className="hidden sm:inline-flex items-center rounded-full border border-[#D4D1EC] bg-white/90 px-4 py-2 text-sm font-semibold text-[#3B3368] hover:bg-[#E9E8F6] active:scale-[0.98] transition-all"
                >
                  Đăng ký nhân viên
                </Link>
                <Link
                  to="/login"
                  className="group inline-flex items-center gap-1.5 rounded-full bg-[#49407E] px-5 py-2 text-sm font-semibold text-white shadow-md shadow-[#49407E]/20 hover:bg-[#3B3368] active:scale-[0.98] transition-all"
                >
                  <LogIn className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" />
                  Đăng nhập
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Intro Section with Floating Orbs & Staggered Entrance */}
        <section className="px-4 sm:px-6 lg:px-8 pt-6 pb-10">
          <div className="max-w-7xl mx-auto rounded-[32px] bg-aurora-hero p-6 sm:p-10 lg:p-14 border border-white/80 shadow-xl shadow-[#8DB9F0]/20 relative overflow-hidden">
            {/* Gently breathing pastel light orbs */}
            <div
              className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full opacity-75 blur-3xl animate-float-slow"
              style={{ background: '#F5BC9E' }}
            />
            <div
              className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full opacity-65 blur-3xl animate-float-reverse"
              style={{ background: '#8DB9F0' }}
            />

            <div className="relative z-10 grid lg:grid-cols-12 gap-10 items-center">
              {/* Left Intro Copy */}
              <div className="lg:col-span-7 space-y-6">
                <div className="animate-hero-up" style={{ animationDelay: '0ms' }}>
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/80 bg-white/75 backdrop-blur-md px-4 py-1.5 text-xs font-semibold text-[#3B3368] shadow-sm">
                    <span className="h-2 w-2 rounded-full bg-[#F5BC9E] ring-2 ring-[#49407E]/20 animate-pulse" />
                    Hệ thống quản lý tài sản nội bộ AssetPulse
                  </span>
                </div>

                <h1
                  className="animate-hero-up text-4xl sm:text-5xl font-extrabold tracking-tight text-[#1E1936] leading-[1.15]"
                  style={{ animationDelay: '90ms' }}
                >
                  Cổng quản lý{' '}
                  <span className="text-[#49407E]">tài sản cố định, khấu hao & điều chuyển</span> của doanh nghiệp.
                </h1>

                <p
                  className="animate-hero-up text-base text-[#362F59]/90 leading-relaxed max-w-2xl"
                  style={{ animationDelay: '180ms' }}
                >
                  <strong>AssetPulse</strong> là trang web nội bộ dùng để quản lý toàn bộ thiết bị và tài sản cố định trong công ty — từ lưu hồ sơ có hình ảnh, cấp phát cho nhân viên, điều chuyển giữa các phòng ban, theo dõi sửa chữa, tính khấu hao hàng tháng cho đến kiểm kê và thanh lý.
                </p>

                <div
                  className="animate-hero-up flex flex-wrap items-center gap-3 pt-1"
                  style={{ animationDelay: '270ms' }}
                >
                  <Link
                    to={isAuthenticated ? appHome : '/login'}
                    className="group inline-flex items-center gap-2 rounded-full bg-[#49407E] px-7 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#49407E]/30 hover:bg-[#3B3368] hover:-translate-y-0.5 active:scale-[0.98] transition-all"
                  >
                    {isAuthenticated ? 'Vào trang làm việc' : 'Đăng nhập hệ thống'}
                    <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>
                  {!isAuthenticated && (
                    <Link
                      to="/register"
                      className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/80 backdrop-blur-md px-6 py-3.5 text-sm font-semibold text-[#3B3368] hover:bg-white hover:-translate-y-0.5 active:scale-[0.98] transition-all shadow-sm"
                    >
                      Đăng ký tài khoản nhân viên
                    </Link>
                  )}
                </div>
              </div>

              {/* Right Interactive Overview Card */}
              <div className="lg:col-span-5 animate-hero-up" style={{ animationDelay: '220ms' }}>
                <div className="rounded-[28px] border border-white/90 bg-white/80 backdrop-blur-xl p-5 shadow-2xl shadow-[#49407E]/15 space-y-4 transition-transform duration-500 hover:-translate-y-1">
                  <div className="flex items-center justify-between border-b border-[#E9E8F6] pb-3.5">
                    <div>
                      <p className="text-xs font-extrabold text-[#2D2650]">Hệ thống theo dõi những gì?</p>
                      <p className="text-[11px] text-[#6B6490]">Trạng thái & thông tin thiết bị được cập nhật tập trung</p>
                    </div>
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#E9E8F6] text-[#49407E]">
                      <Package className="w-4 h-4" />
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {PREVIEW_ASSETS.map((item, idx) => {
                      const isHighlighted = activePreviewIdx === idx;
                      return (
                        <div
                          key={item.code}
                          onMouseEnter={() => setActivePreviewIdx(idx)}
                          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 cursor-default transition-all duration-300 ${
                            isHighlighted
                              ? 'bg-white border-[#8DB9F0] shadow-md shadow-[#8DB9F0]/20 -translate-y-0.5 scale-[1.01]'
                              : 'bg-white/85 border-[#E9E8F6] shadow-sm opacity-90 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-300 ${
                                isHighlighted
                                  ? 'bg-gradient-to-br from-[#49407E] to-[#6B8DE3] text-white'
                                  : 'bg-[#E9E8F6] text-[#49407E]'
                              }`}
                            >
                              <Laptop className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[11px] font-bold text-[#49407E]">{item.code}</p>
                              <p className="text-xs font-semibold text-[#1E1936] truncate">{item.name}</p>
                              <p className="text-[11px] text-[#6B6490] truncate">{item.dept}</p>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${item.statusCls}`}>
                              {item.status}
                            </span>
                            <span className="text-[10px] text-[#6B6490]">{item.note}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Subtle step indicator dots */}
                  <div className="flex items-center justify-center gap-1.5 pt-1">
                    {PREVIEW_ASSETS.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Thiết bị minh họa ${idx + 1}`}
                        onClick={() => setActivePreviewIdx(idx)}
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          activePreviewIdx === idx ? 'w-6 bg-[#49407E]' : 'w-1.5 bg-[#D4D1EC] hover:bg-[#8DB9F0]'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main Capabilities with Staggered Scroll Reveal */}
        <section id="chuc-nang" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 scroll-mt-16">
          <Reveal className="text-center max-w-2xl mx-auto mb-12">
            <span className="inline-block rounded-full bg-[#E9E8F6] border border-[#D4D1EC] px-3.5 py-1 text-xs font-bold text-[#49407E]">
              Chức năng của hệ thống
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight text-[#1E1936] mt-3">
              AssetPulse hỗ trợ những nghiệp vụ nào?
            </h2>
            <p className="text-sm text-[#5B5480] mt-3 leading-relaxed">
              Các phân hệ được thiết kế xoay quanh toàn bộ hoạt động quản lý tài sản hằng ngày tại doanh nghiệp.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {CAPABILITIES.map((f, idx) => {
              const Icon = f.icon;
              return (
                <Reveal key={f.title} delayMs={idx * 70}>
                  <div className="group relative h-full overflow-hidden rounded-3xl border border-white bg-white/85 backdrop-blur-md p-6 shadow-sm hover:-translate-y-1.5 hover:border-[#8DB9F0] hover:shadow-xl hover:shadow-[#8DB9F0]/20 transition-all duration-300">
                    <div
                      className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${f.barColor} scale-x-0 origin-left group-hover:scale-x-100 transition-transform duration-300`}
                    />
                    <div
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl ${f.color} mb-4 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-bold text-[#1E1936]">{f.title}</h3>
                    <p className="text-sm text-[#564F7B] mt-2 leading-relaxed">{f.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* Asset Lifecycle Flow with Interactive Steps */}
        <section id="vong-doi" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 scroll-mt-20">
          <Reveal>
            <div className="rounded-[32px] bg-twilight-card text-white p-8 sm:p-12 shadow-xl shadow-[#251F42]/20 relative overflow-hidden">
              <div className="max-w-2xl mb-10">
                <span className="inline-block rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-semibold text-[#F5BC9E]">
                  Quy trình hoạt động
                </span>
                <h2 className="text-3xl font-extrabold tracking-tight mt-3">
                  Vòng đời quản lý một tài sản trên hệ thống
                </h2>
                <p className="text-sm text-[#D5D2EE] mt-2 leading-relaxed">
                  Mỗi tài sản đều được ghi nhận đầy đủ trạng thái và lịch sử từ lúc nhập kho cho đến khi kết thúc sử dụng.
                </p>
              </div>

              <div className="relative">
                {/* Subtle connecting line on desktop */}
                <div className="hidden lg:block absolute top-9 left-8 right-8 h-px bg-gradient-to-r from-[#8DB9F0]/30 via-[#F5BC9E]/50 to-[#8DB9F0]/30" />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 relative z-10">
                  {LIFECYCLE_STEPS.map((s, idx) => {
                    const Icon = s.icon;
                    const isActive = activeStepIdx === idx;
                    return (
                      <div
                        key={s.step}
                        onMouseEnter={() => setActiveStepIdx(idx)}
                        className={`group rounded-2xl border p-5 flex flex-col justify-between space-y-3 cursor-default transition-all duration-300 ${
                          isActive
                            ? 'border-[#8DB9F0]/60 bg-white/[0.12] -translate-y-1.5 shadow-lg shadow-[#8DB9F0]/15'
                            : 'border-white/10 bg-white/[0.06] hover:bg-white/[0.10] hover:-translate-y-1'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-extrabold text-[#F5BC9E]">Bước {s.step}</span>
                          <div
                            className={`flex h-8 w-8 items-center justify-center rounded-xl transition-all duration-300 ${
                              isActive
                                ? 'bg-[#8DB9F0] text-[#18132B] scale-110'
                                : 'bg-[#8DB9F0]/20 text-[#8DB9F0] group-hover:scale-105'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-white">{s.title}</h3>
                          <p className="text-xs text-[#D5D2EE]/85 mt-1.5 leading-relaxed">{s.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        {/* Roles Section */}
        <section id="vai-tro" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 scroll-mt-20">
          <Reveal className="text-center max-w-2xl mx-auto mb-12">
            <span className="inline-block rounded-full bg-[#F5BC9E]/35 border border-[#F5BC9E] px-3.5 py-1 text-xs font-bold text-[#7A3B1E]">
              Đối tượng sử dụng
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight text-[#1E1936] mt-3">
              Phân quyền theo 4 vai trò trong doanh nghiệp
            </h2>
            <p className="text-sm text-[#5B5480] mt-2.5">
              Mỗi vai trò có không gian làm việc và quyền thao tác tương ứng với trách nhiệm của mình.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {ROLES.map((r, idx) => {
              const Icon = r.icon;
              return (
                <Reveal key={r.title} delayMs={idx * 80}>
                  <div className="group h-full rounded-3xl border border-white bg-white/85 backdrop-blur-md p-5 shadow-sm hover:-translate-y-1.5 hover:border-[#8DB9F0] hover:shadow-lg hover:shadow-[#8DB9F0]/15 transition-all duration-300 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-4">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${r.iconBg} transition-transform duration-300 group-hover:scale-110`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${r.badgeCls}`}>
                          {r.badge}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-[#1E1936]">{r.title}</h3>
                      <ul className="mt-3 space-y-2.5">
                        {r.items.map((pt) => (
                          <li key={pt} className="flex items-start gap-2 text-xs text-[#564F7B] leading-relaxed">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#5B6EC4] shrink-0 mt-0.5" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* Bottom Access Section */}
        <section className="px-4 sm:px-6 lg:px-8 pb-16">
          <Reveal>
            <div className="max-w-4xl mx-auto rounded-[32px] bg-aurora-soft border border-white p-10 sm:p-12 text-center space-y-4 shadow-lg shadow-[#8DB9F0]/15">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1E1936]">
                Truy cập vào hệ thống AssetPulse
              </h2>
              <p className="text-sm text-[#4C456E] max-w-xl mx-auto leading-relaxed">
                Sử dụng tài khoản Quản trị / Quản lý được cấp hoặc đăng ký tài khoản Nhân viên bằng Gmail cá nhân để bắt đầu sử dụng.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link
                  to={isAuthenticated ? appHome : '/login'}
                  className="group inline-flex items-center gap-2 rounded-full bg-[#49407E] px-7 py-3 text-sm font-semibold text-white shadow-lg shadow-[#49407E]/25 hover:bg-[#3B3368] hover:-translate-y-0.5 active:scale-[0.98] transition-all"
                >
                  {isAuthenticated ? 'Vào trang làm việc' : 'Đăng nhập'}
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                {!isAuthenticated && (
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 rounded-full border border-white bg-white/85 px-7 py-3 text-sm font-semibold text-[#3B3368] hover:bg-white hover:-translate-y-0.5 active:scale-[0.98] transition-all shadow-sm"
                  >
                    Đăng ký nhân viên
                  </Link>
                )}
              </div>
            </div>
          </Reveal>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DFDDF0] bg-white/70 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#5B5480]">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#49407E]" />
            <span className="font-bold text-[#1E1936]">AssetPulse</span>
            <span>— Hệ thống Quản lý Tài sản Cố định, Khấu hao & Điều chuyển Nội bộ</span>
          </div>
          <p>© {new Date().getFullYear()} AssetPulse.</p>
        </div>
      </footer>
    </div>
  );
};
