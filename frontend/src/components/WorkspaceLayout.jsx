import {
  Briefcase,
  ClipboardList,
  Kanban,
  KeyRound,
  LogOut,
  Map,
  Receipt,
  UsersRound,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { ChangePasswordModal } from '@/components/ChangePasswordModal';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/context/AuthContext';
import { getInitials, ROLE_META } from '@/lib/api';

const ROLE_BADGE_VARIANT = {
  SALE: 'info',
  DIEU_HANH: 'warning',
  KE_TOAN: 'success',
  QUAN_LY: 'secondary',
};

export function WorkspaceLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [pwOpen, setPwOpen] = useState(false);

  const roleMeta = ROLE_META[user?.role] || ROLE_META.SALE;

  const navItems = [
    {
      to: '/workspace',
      label: 'Kanban & Công việc',
      icon: Kanban,
      end: true,
      roles: ['SALE', 'DIEU_HANH', 'KE_TOAN', 'QUAN_LY'],
    },
    {
      to: '/workspace/leads',
      label: user?.role === 'SALE' ? 'Lead của tôi' : 'Giám sát Lead',
      icon: UsersRound,
      roles: ['SALE', 'QUAN_LY'],
    },
    {
      to: '/workspace/finance',
      label: 'Thu / Chi & Hóa đơn',
      icon: Receipt,
      roles: ['KE_TOAN', 'QUAN_LY'],
    },
    {
      to: '/workspace/requests',
      label: 'Đề xuất trình duyệt',
      icon: ClipboardList,
      roles: ['SALE', 'DIEU_HANH', 'KE_TOAN', 'QUAN_LY'],
    },
    {
      to: '/workspace/tours',
      label: 'Danh mục Tour',
      icon: Map,
      roles: ['SALE', 'DIEU_HANH', 'KE_TOAN', 'QUAN_LY'],
    },
  ].filter((item) => item.roles.includes(user?.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-4 px-5 py-3">
          <div className="flex items-center gap-3">
            <BrandLogo size={36} />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-foreground">
                  My Quy Nhơn — Workspace
                </span>
                <Badge
                  variant={ROLE_BADGE_VARIANT[user?.role] || 'secondary'}
                  className="text-[10px] font-bold uppercase"
                >
                  <Briefcase className="h-3 w-3" />
                  {roleMeta.shortBadge}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Không gian tác nghiệp theo vai trò: Chốt khách → Điều tour → Thu/Chi → Xuất hóa đơn
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2.5 rounded-xl border border-border bg-secondary/50 px-3 py-1.5 sm:flex">
              <Avatar className="h-7 w-7">
                <AvatarFallback className={roleMeta.avatarClass}>
                  {getInitials(user?.fullName)}
                </AvatarFallback>
              </Avatar>
              <div className="leading-tight">
                <p className="text-xs font-bold text-foreground">{user?.fullName}</p>
                <p className="font-mono text-[10px] text-muted-foreground">{user?.username}</p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPwOpen(true)}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đổi mật khẩu</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          </div>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/70">
          <div className="mx-auto flex max-w-[1380px] gap-1 overflow-x-auto px-5 py-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                      isActive
                        ? 'bg-primary text-primary-foreground shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-foreground'
                    }`
                  }
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1380px] p-5 sm:p-6">
        <Outlet />
      </main>

      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  );
}
