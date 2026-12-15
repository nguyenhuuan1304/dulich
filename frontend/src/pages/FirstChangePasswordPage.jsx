import {
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/context/AuthContext';

export function FirstChangePasswordPage() {
  const { user, completeFirstPasswordChange, logout } = useAuth();
  const navigate = useNavigate();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checks = useMemo(() => {
    return {
      minLength: newPassword.length >= 8,
      hasUpper: /[A-Z]/.test(newPassword),
      hasLower: /[a-z]/.test(newPassword),
      hasNumber: /[0-9]/.test(newPassword),
    };
  }, [newPassword]);

  const passedCount = Object.values(checks).filter(Boolean).length;

  const strengthMeta = useMemo(() => {
    if (!newPassword) {
      return { label: 'Chưa nhập', color: 'text-muted-foreground', barColor: 'bg-slate-200' };
    }
    if (passedCount <= 1) {
      return { label: 'Yếu', color: 'text-red-600', barColor: 'bg-red-500' };
    }
    if (passedCount <= 3) {
      return { label: 'Trung bình', color: 'text-amber-600', barColor: 'bg-amber-500' };
    }
    return { label: 'Mạnh', color: 'text-emerald-600', barColor: 'bg-emerald-500' };
  }, [newPassword, passedCount]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (passedCount < 4) {
      setError('Vui lòng đáp ứng đủ 4 tiêu chí bảo mật của mật khẩu mới.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Xác nhận mật khẩu mới chưa trùng khớp.');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await completeFirstPasswordChange(
        newPassword,
        confirmPassword,
      );
      if (updated.role === 'ADMIN') {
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Card className="w-full max-w-[440px] rounded-2xl shadow-sm">
        <CardHeader className="items-center pt-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-primary">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <CardTitle className="mt-3 text-xl">Thiết lập mật khẩu mới</CardTitle>
          <CardDescription className="mt-1.5 leading-relaxed">
            Xin chào <strong className="font-semibold text-foreground">{user?.fullName}</strong>, vì đây là lần đăng nhập đầu tiên, bạn bắt buộc phải đổi mật khẩu mặc định để bảo mật tài khoản trước khi vào không gian làm việc.
          </CardDescription>
        </CardHeader>

        <CardContent className="px-8 pb-8">
          {error && (
            <Alert variant="destructive" className="mb-4">
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="fc-new">Mật khẩu mới</Label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="fc-new"
                  type={showNew ? 'text' : 'password'}
                  required
                  placeholder="Nhập mật khẩu mới"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="h-10 rounded-xl pr-10 pl-9"
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              <div className="pt-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-muted-foreground">Độ mạnh mật khẩu</span>
                  <span className={`font-semibold ${strengthMeta.color}`}>
                    {strengthMeta.label}
                  </span>
                </div>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((step) => (
                    <div
                      key={step}
                      className={`h-1.5 rounded-full transition-colors ${
                        newPassword && passedCount >= step
                          ? strengthMeta.barColor
                          : 'bg-slate-200'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-2 text-[11px]">
                <CriteriaItem ok={checks.minLength} label="Tối thiểu 8 ký tự" />
                <CriteriaItem ok={checks.hasUpper} label="Gồm chữ hoa (A-Z)" />
                <CriteriaItem ok={checks.hasLower} label="Gồm chữ thường (a-z)" />
                <CriteriaItem ok={checks.hasNumber} label="Gồm chữ số (0-9)" />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="fc-confirm">Xác nhận mật khẩu mới</Label>
              <div className="relative">
                <RotateCcw className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="fc-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  required
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="h-10 rounded-xl pr-10 pl-9"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              size="lg"
              className="mt-2 w-full rounded-xl font-semibold"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {submitting
                  ? 'Đang cập nhật...'
                  : 'Cập nhật mật khẩu & Vào làm việc'}
              </span>
            </Button>
          </form>

          <Separator className="my-5" />

          <div className="text-center">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              <LogOut className="h-3.5 w-3.5" />
              Đăng xuất / Đổi tài khoản khác
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function CriteriaItem({ ok, label }) {
  return (
    <div
      className={`flex items-center gap-1.5 ${
        ok ? 'font-medium text-emerald-600' : 'text-muted-foreground'
      }`}
    >
      {ok ? (
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
      ) : (
        <Circle className="h-3.5 w-3.5 shrink-0 text-slate-300" />
      )}
      <span>{label}</span>
    </div>
  );
}
