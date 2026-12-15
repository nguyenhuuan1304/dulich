import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  ClipboardCheck,
  KeyRound,
  LayoutGrid,
  LogOut,
  Map,
  Menu,
  Network,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { ChangePasswordModal } from '@/components/ChangePasswordModal';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, getInitials } from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';

export function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [pwOpen, setPwOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { data: pendingApprovals = [] } = useQuery({
    queryKey: queryKeys.approvals('PENDING'),
    queryFn: () => apiRequest('/approvals?status=PENDING'),
  });

  const pendingCount = Array.isArray(pendingApprovals)
    ? pendingApprovals.length
    : 0;

  const navItems = [
    { to: '/admin/dashboard', label: 'Dashboard Tổng quan', icon: LayoutGrid },
    {
      to: '/admin/approvals',
      label: 'Trung tâm Phê duyệt',
      icon: ClipboardCheck,
      badge: pendingCount,
    },
    { to: '/admin/leads', label: 'Phân bổ Lead AI / Fanpage', icon: Network },
    { to: '/admin/tours', label: 'Quản lý Sản phẩm & Lịch trình', icon: Map },
    { to: '/admin/users', label: 'Quản lý Nhân sự & Phân quyền', icon: Users },
    { to: '/admin/reports', label: 'Báo cáo & Quyết toán', icon: BarChart3 },
  ];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[258px] shrink-0 border-r border-border bg-white lg:block">
        <div className="sticky top-0 h-screen">
          <AdminSidebarContent
            navItems={navItems}
            user={user}
            onOpenPw={() => setPwOpen(true)}
            onLogout={handleLogout}
            onNavClick={() => setMobileMenuOpen(false)}
          />
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border bg-white px-4 py-3 lg:hidden">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={32} />
            <span className="text-sm font-bold text-foreground">
              My Quy Nhơn ERP
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </Button>
        </header>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 w-[270px] bg-white shadow-xl">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setMobileMenuOpen(false)}
                className="absolute right-2 top-3"
              >
                <X className="h-5 w-5" />
              </Button>
              <AdminSidebarContent
                navItems={navItems}
                user={user}
                onOpenPw={() => setPwOpen(true)}
                onLogout={handleLogout}
                onNavClick={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>
        )}

        <main className="flex-1 p-5 sm:p-7">
          <div className="mx-auto max-w-[1220px]">
            <Outlet />
          </div>
        </main>
      </div>

      <ChangePasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  );
}

function AdminSidebarContent({
  navItems,
  user,
  onOpenPw,
  onLogout,
  onNavClick,
}) {
  return (
    <div className="flex h-full flex-col justify-between bg-white">
      <div>
        <div className="px-5 pt-5 pb-4">
          <div className="flex items-center gap-3">
            <BrandLogo size={38} />
            <div>
              <p className="text-sm font-bold leading-tight text-foreground">
                My Quy Nhơn
              </p>
              <p className="text-[11px] font-medium text-muted-foreground">
                Travel ERP CMS
              </p>
            </div>
          </div>

          <div className="mt-3.5">
            <Badge className="gap-1.5 border-transparent bg-red-600 px-3 py-1 text-[10px] font-bold tracking-wide text-white uppercase hover:bg-red-600">
              <span className="h-1.5 w-1.5 rounded-full bg-white" />
              ADMIN / GIÁM ĐỐC
            </Badge>
          </div>
        </div>

        <nav className="mt-2 space-y-1 px-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavClick}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition ${
                    isActive
                      ? 'bg-accent/70 font-semibold text-primary ring-1 ring-sky-200/70'
                      : 'text-slate-600 hover:bg-secondary hover:text-foreground'
                  }`
                }
              >
                <span className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-orange-500 px-1.5 text-[11px] font-bold text-white">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div>
        <Separator />
        <div className="p-4">
          <div className="flex items-center gap-3">
            <Avatar className="h-9 w-9">
              <AvatarFallback className="bg-primary text-white">
                {getInitials(user?.fullName)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-foreground">
                {user?.fullName}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {user?.username}
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onOpenPw}>
              <KeyRound className="h-3.5 w-3.5" />
              <span>Đổi pass</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onLogout}
              className="hover:border-red-200 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
