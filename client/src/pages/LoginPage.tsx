import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { GoogleLogin } from '@react-oauth/google';
import {
  ShieldCheck,
  Lock,
  Mail,
  User,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  UserPlus,
  LogIn,
  Building2,
  AlertCircle,
} from 'lucide-react';
import { authApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../utils/format';

const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

interface Props {
  initialMode?: 'login' | 'register';
}

export const LoginPage: React.FC<Props> = ({ initialMode = 'login' }) => {
  const { login, loginWithGoogle } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [showGoogleGuide, setShowGoogleGuide] = useState(false);
  const [googleUnregisteredMsg, setGoogleUnregisteredMsg] = useState('');
  const [registeredNotice, setRegisteredNotice] = useState<{ username: string; email: string } | null>(null);

  const [regForm, setRegForm] = useState({
    full_name: '',
    email: '',
    username: '',
    department_id: '',
    password: '',
    confirm_password: '',
  });
  const [regLoading, setRegLoading] = useState(false);

  const { data: publicDeptsRes } = useQuery({
    queryKey: ['public-departments'],
    queryFn: () => authApi.listPublicDepartments(),
    enabled: mode === 'register',
  });

  const performLogin = async (loginId: string, loginPass: string) => {
    setLoading(true);
    try {
      const loggedUser = await login(loginId, loginPass);
      toast.success('Đăng nhập thành công', `Xin chào ${loggedUser.full_name}`);
      navigate(loggedUser.role === 'EMPLOYEE' ? '/my-assets' : '/dashboard', { replace: true });
    } catch (err) {
      toast.error('Đăng nhập thất bại', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credential?: string) => {
    if (!credential) {
      toast.error('Đăng nhập Google thất bại', 'Không nhận được mã xác thực từ Google.');
      return;
    }
    setLoading(true);
    setGoogleUnregisteredMsg('');
    try {
      const loggedUser = await loginWithGoogle(credential);
      toast.success('Đăng nhập bằng Google thành công', `Xin chào ${loggedUser.full_name}`);
      navigate(loggedUser.role === 'EMPLOYEE' ? '/my-assets' : '/dashboard', { replace: true });
    } catch (err) {
      const msg = extractApiError(err);
      toast.error('Không thể đăng nhập bằng Google', msg);
      if (msg.includes('EMAIL_NOT_REGISTERED')) {
        setGoogleUnregisteredMsg(msg.replace('[EMAIL_NOT_REGISTERED] ', ''));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performLogin(identifier, password);
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!GMAIL_REGEX.test(regForm.email.trim())) {
      toast.error('Gmail không hợp lệ', 'Nhân viên bắt buộc sử dụng địa chỉ Gmail cá nhân (@gmail.com).');
      return;
    }
    if (regForm.password.length < 6) {
      toast.error('Mật khẩu quá ngắn', 'Mật khẩu phải có ít nhất 6 ký tự.');
      return;
    }
    if (regForm.password !== regForm.confirm_password) {
      toast.error('Mật khẩu không khớp', 'Vui lòng nhập lại mật khẩu trùng khớp.');
      return;
    }

    setRegLoading(true);
    try {
      const res = await authApi.registerEmployee({
        full_name: regForm.full_name.trim(),
        email: regForm.email.trim().toLowerCase(),
        username: regForm.username.trim().toLowerCase(),
        password: regForm.password,
        department_id: regForm.department_id || undefined,
      });

      toast.success('Đăng ký tài khoản nhân viên thành công!', res.message);
      setRegisteredNotice({ username: res.data.username, email: res.data.email });
      setIdentifier(res.data.email);
      setPassword('');
      setRegForm({ full_name: '', email: '', username: '', department_id: '', password: '', confirm_password: '' });
      setMode('login');
    } catch (err) {
      toast.error('Đăng ký thất bại', extractApiError(err));
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-aurora-soft">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-twilight-card p-12 text-white relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-35"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #8DB9F0 0%, transparent 45%), radial-gradient(circle at 80% 80%, #F5BC9E 0%, transparent 45%)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8DB9F0] to-[#5B6EC4] text-[#18132B] shadow-lg shadow-[#8DB9F0]/25">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xl font-extrabold tracking-tight">AssetPulse</p>
            <p className="text-xs text-[#D5D2EE]">Hệ thống quản lý tài sản nội bộ</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5BC9E]/40 bg-[#F5BC9E]/15 px-3 py-1 text-xs font-semibold text-[#F5BC9E]">
            <Sparkles className="w-3.5 h-3.5" />
            Cổng quản lý tài sản cố định
          </span>
          <h2 className="text-4xl font-extrabold tracking-tight leading-tight">
            Quản lý tài sản tập trung, rõ ràng trong từng quy trình.
          </h2>
          <p className="text-[#D5D2EE] text-sm leading-relaxed">
            Theo dõi đầy đủ hồ sơ thiết bị, cấp phát, điều chuyển giữa các phòng ban, bảo trì, tính khấu hao hàng tháng và kiểm kê định kỳ trên một nền tảng thống nhất.
          </p>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {[
              'Hồ sơ & hình ảnh thiết bị',
              'Cấp phát & điều chuyển nội bộ',
              'Theo dõi bảo trì & khấu hao',
              'Kiểm kê & lịch sử thay đổi',
            ].map((feature) => (
              <div
                key={feature}
                className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.06] backdrop-blur-md px-3.5 py-2.5 text-xs text-[#F3F2FA]"
              >
                <CheckCircle2 className="w-4 h-4 text-[#8DB9F0] shrink-0" />
                <span>{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#B7B2D6]">
          AssetPulse — Hệ thống Quản lý Tài sản Cố định, Khấu hao & Điều chuyển
        </p>
      </div>

      {/* Right Auth Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-5">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Quay lại trang giới thiệu
            </Link>
          </div>

          <div className="lg:hidden flex items-center gap-2.5 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-lg font-extrabold text-slate-900 leading-none">AssetPulse</p>
              <p className="text-xs text-slate-500 mt-0.5">Quản lý tài sản cố định</p>
            </div>
          </div>

          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-2 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all ${
                mode === 'login' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <LogIn className="w-4 h-4" />
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all ${
                mode === 'register' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              Đăng ký nhân viên 
            </button>
          </div>

          {mode === 'login' ? (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Đăng nhập hệ thống</h1>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Nhân viên đăng nhập bằng <strong>Tên đăng nhập</strong> hoặc <strong>Gmail cá nhân</strong> đã đăng ký. Cấp Quản lý đăng nhập bằng tài khoản do Quản trị viên cấp.
                </p>
              </div>

              {registeredNotice && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                  <p className="font-bold">Đăng ký thành công!</p>
                  <p className="mt-0.5">
                    Hãy đăng nhập bằng Gmail <strong>{registeredNotice.email}</strong> (hoặc tên đăng nhập{' '}
                    <strong>{registeredNotice.username}</strong>) cùng mật khẩu vừa tạo, hoặc bấm nút <strong>Đăng nhập bằng Google</strong> bên dưới.
                  </p>
                </div>
              )}

              <form
                onSubmit={handleLoginSubmit}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Gmail cá nhân hoặc Tên đăng nhập
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="VD: nguyenvana@gmail.com hoặc nguyenvana"
                      className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Mật khẩu</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
                >
                  {loading ? 'Đang xác thực...' : 'Đăng nhập'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                {/* Google OAuth Divider & Button */}
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-200" />
                  <span className="mx-3 shrink-0 text-[11px] font-medium text-slate-400">
                    Hoặc đăng nhập bằng Gmail đã đăng ký
                  </span>
                  <div className="flex-grow border-t border-slate-200" />
                </div>

                {GOOGLE_CLIENT_ID ? (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-full flex justify-center">
                      <GoogleLogin
                        onSuccess={(resp) => handleGoogleSuccess(resp.credential)}
                        onError={() =>
                          toast.error('Đăng nhập Google thất bại', 'Không thể mở cửa sổ xác thực Google.')
                        }
                        theme="outline"
                        size="large"
                        shape="rectangular"
                        text="signin_with"
                        width="352"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 text-center">
                      Chỉ cho phép đăng nhập với tài khoản Gmail đã đăng ký trong hệ thống.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setShowGoogleGuide((v) => !v)}
                      className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.28 14.3a7.18 7.18 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
                        />
                      </svg>
                      Đăng nhập nhanh bằng Google
                    </button>
                    {showGoogleGuide && (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 space-y-1 leading-relaxed">
                        <p className="font-bold flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          Cần cấu hình Google Client ID để bật cửa sổ chọn Gmail thật:
                        </p>
                        <p>1. Tạo OAuth 2.0 Client ID (Web) trên Google Cloud Console và thêm nguồn JavaScript: <code className="font-semibold">http://localhost:5173</code>.</p>
                        <p>2. Thêm <code className="font-semibold">VITE_GOOGLE_CLIENT_ID=...</code> vào <code className="font-semibold">client/.env</code>.</p>
                        <p>3. Thêm <code className="font-semibold">GOOGLE_CLIENT_ID=...</code> vào <code className="font-semibold">server/.env</code> rồi khởi động lại server.</p>
                      </div>
                    )}
                  </div>
                )}

                {googleUnregisteredMsg && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 space-y-2">
                    <p>{googleUnregisteredMsg}</p>
                    <button
                      type="button"
                      onClick={() => {
                        setGoogleUnregisteredMsg('');
                        setMode('register');
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-700 hover:underline"
                    >
                      Chuyển sang đăng ký
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <p className="text-center text-xs text-slate-500 pt-1">
                  Bạn là nhân viên mới?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Đăng ký ngay 
                  </button>
                </p>
              </form>
            </>
          ) : (
            <>
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">Đăng ký Tài khoản Nhân viên</h1>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Đăng ký bằng <strong>Gmail cá nhân (@gmail.com)</strong>, tên đăng nhập và mật khẩu của bạn. Tài khoản sau khi tạo sẽ được Quản trị hệ thống quản lý.
                </p>
              </div>

              <form
                onSubmit={handleRegisterSubmit}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3.5"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Họ và tên <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={regForm.full_name}
                      onChange={(e) => setRegForm({ ...regForm, full_name: e.target.value })}
                      placeholder="VD: Nguyễn Văn A"
                      className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gmail cá nhân (@gmail.com) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={regForm.email}
                      onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                      placeholder="tenban@gmail.com"
                      className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Tên đăng nhập <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regForm.username}
                      onChange={(e) => setRegForm({ ...regForm, username: e.target.value })}
                      placeholder="vd: nguyenvana"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Phòng ban</label>
                    <div className="relative">
                      <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={regForm.department_id}
                        onChange={(e) => setRegForm({ ...regForm, department_id: e.target.value })}
                        className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                      >
                        <option value="">-- Chọn phòng --</option>
                        {(publicDeptsRes?.data || []).map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.code} — {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Mật khẩu <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regForm.password}
                      onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                      placeholder="Tối thiểu 6 ký tự"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nhập lại mật khẩu <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regForm.confirm_password}
                      onChange={(e) => setRegForm({ ...regForm, confirm_password: e.target.value })}
                      placeholder="Nhập lại mật khẩu"
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={regLoading}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors disabled:opacity-60"
                >
                  {regLoading ? 'Đang tạo tài khoản...' : 'Đăng ký bằng Gmail cá nhân'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-center text-xs text-slate-500 pt-1">
                  Đã có tài khoản?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Quay lại Đăng nhập
                  </button>
                </p>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
