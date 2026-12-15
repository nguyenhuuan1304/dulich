import { Eye, EyeOff, Lock, User } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/context/AuthContext';

const DEMO_ACCOUNTS = [
  { label: 'Giám đốc (Root)', username: 'admin.giamdoc', pass: 'Admin@1234', role: 'Executive View' },
  { label: 'Sale (Lần đầu đổi pass)', username: 'sale.an', pass: 'User@1234', role: 'Forced Change PW' },
  { label: 'Sale (Đang hoạt động)', username: 'sale.bao', pass: 'User@1234', role: 'Workspace' },
  { label: 'Điều hành tour', username: 'dieuhanh.tuan', pass: 'User@1234', role: 'Workspace' },
  { label: 'Kế toán', username: 'ketoan.ha', pass: 'User@1234', role: 'Workspace' },
  { label: 'Quản lý chung', username: 'quanly.linh', pass: 'User@1234', role: 'Workspace' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [showDemoPicker, setShowDemoPicker] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(username, password, remember);
      if (user.mustChangePassword) {
        navigate('/first-change-password', { replace: true });
      } else if (user.role === 'ADMIN') {
        navigate('/admin/dashboard', { replace: true });
      } else {
        navigate('/workspace', { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white lg:flex-row">
      {/* Left coastal panel */}
      <div className="relative flex min-h-[280px] flex-col justify-between overflow-hidden bg-[#063f64] p-8 text-white lg:w-[52%] lg:p-12">
        <img
          src="/eo-gio-bg.jpg"
          alt="Eo Gió - Kỳ Co Quy Nhơn"
          className="absolute inset-0 h-full w-full object-cover object-center"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#043658]/80 via-[#084c77]/65 to-[#032b47]/90" />

        <div className="relative z-10 flex items-center gap-3.5">
          <BrandLogo size={42} />
          <div>
            <p className="text-sm font-extrabold tracking-wide text-white uppercase">
              MY QUY NHƠN TOURIST
            </p>
            <p className="text-xs font-medium text-sky-100/85">
              Internal Travel ERP System
            </p>
          </div>
        </div>

        <div className="relative z-10 my-10 max-w-lg lg:my-0">
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">
            Hệ thống Quản trị &amp; Điều hành Tour Nội bộ
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-sky-100/90 sm:text-base">
            Nền tảng tập trung quản lý dữ liệu khách hàng, điều phối lịch trình tour ghép/đoàn và kiểm soát tài chính thời gian thực.
          </p>
        </div>

        <div className="relative z-10 text-xs text-sky-100/75">
          © 2026 Internal Travel ERP System. All rights reserved.
        </div>
      </div>

      {/* Right login card panel */}
      <div className="flex flex-1 items-center justify-center bg-white px-6 py-12 sm:px-12 lg:w-[48%]">
        <div className="w-full max-w-[400px]">
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Đăng nhập hệ thống
          </h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Vui lòng nhập thông tin tài khoản nội bộ được cấp.
          </p>

          {error && (
            <Alert variant="destructive" className="mt-5">
              {error}
            </Alert>
          )}

          {showForgotInfo && (
            <Alert variant="info" className="mt-5 leading-relaxed">
              <span>
                Vì lý do bảo mật nội bộ, nhân sự quên mật khẩu vui lòng liên hệ trực tiếp{' '}
                <strong className="font-semibold">Giám đốc (admin.giamdoc)</strong> để được cấp lại mật khẩu mặc định.
              </span>
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="space-y-1.5">
              <Label htmlFor="login-username" className="text-sm">
                Tên đăng nhập
              </Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  placeholder="VD: sale.an, dieuhanh.binh"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="h-10 rounded-xl pl-10"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="login-password" className="text-sm">
                Mật khẩu
              </Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-10 rounded-xl pr-10 pl-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Hiện/Ẩn mật khẩu"
                  className="absolute right-3 top-2.5 rounded-md p-0.5 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember-me"
                  checked={remember}
                  onCheckedChange={(val) => setRemember(Boolean(val))}
                />
                <Label
                  htmlFor="remember-me"
                  className="cursor-pointer font-normal text-slate-600"
                >
                  Ghi nhớ đăng nhập
                </Label>
              </div>

              <button
                type="button"
                onClick={() => setShowForgotInfo(!showForgotInfo)}
                className="font-medium text-muted-foreground hover:text-primary"
              >
                Quên mật khẩu? Liên hệ Giám đốc
              </button>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              size="lg"
              className="w-full rounded-xl font-semibold"
            >
              {submitting ? 'Đang xác thực...' : 'Đăng nhập'}
            </Button>
          </form>

          <Alert className="mt-6 leading-relaxed">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>
              Hệ thống chỉ dành cho nhân sự nội bộ. Nếu chưa có tài khoản, vui lòng liên hệ trực tiếp Giám đốc (Admin) để được khởi tạo.
            </span>
          </Alert>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setShowDemoPicker(!showDemoPicker)}
              className="text-[11px] font-medium text-muted-foreground hover:text-primary"
            >
              {showDemoPicker ? 'Ẩn danh sách tài khoản test' : 'Điền nhanh tài khoản test hệ thống'}
            </button>

            {showDemoPicker && (
              <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-xl border border-border bg-secondary/50 p-2.5 text-left sm:grid-cols-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => {
                      setUsername(acc.username);
                      setPassword(acc.pass);
                      setError('');
                    }}
                    className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-left transition hover:border-primary hover:bg-accent/30"
                  >
                    <div className="text-[11px] font-semibold text-foreground">{acc.label}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {acc.username} · {acc.role}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
