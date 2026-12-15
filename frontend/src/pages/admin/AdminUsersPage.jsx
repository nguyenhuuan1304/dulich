import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Pencil,
  Search,
  Unlock,
  UserPlus,
} from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  apiRequest,
  formatLastLogin,
  getInitials,
  ROLE_META,
} from '@/lib/api';
import { queryKeys } from '@/lib/queryClient';

const STAFF_ROLE_OPTIONS = [
  { value: 'SALE', label: 'Sale (Kinh doanh & Chốt khách)' },
  { value: 'DIEU_HANH', label: 'Điều hành (Điều phối Tour)' },
  { value: 'KE_TOAN', label: 'Kế toán (Thu/Chi & Hóa đơn)' },
  { value: 'QUAN_LY', label: 'Quản lý chung (Giám sát vận hành)' },
];

const ROLE_BADGE_VARIANT = {
  ADMIN: 'purple',
  SALE: 'info',
  DIEU_HANH: 'warning',
  KE_TOAN: 'success',
  QUAN_LY: 'secondary',
};

export function AdminUsersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [copiedId, setCopiedId] = useState(null);
  const [toast, setToast] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    username: '',
    phone: '',
    role: 'SALE',
    defaultPassword: 'User@1234',
  });
  const [createdCredentials, setCreatedCredentials] = useState(null);
  const [formError, setFormError] = useState('');

  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phone: '',
    role: 'SALE',
  });

  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('User@1234');
  const [resetResult, setResetResult] = useState(null);

  const filters = {
    search: search.trim(),
    role: roleFilter,
    status: statusFilter,
  };

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.users(filters),
    queryFn: () => {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.role !== 'ALL') params.set('role', filters.role);
      if (filters.status !== 'ALL') params.set('status', filters.status);
      return apiRequest(`/users?${params.toString()}`);
    },
  });

  const users = data?.users ?? [];
  const stats = data?.stats ?? {
    total: 0,
    active: 0,
    pendingFirstChange: 0,
    locked: 0,
  };

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const invalidateUsers = () => {
    qc.invalidateQueries({ queryKey: queryKeys.usersRoot });
  };

  const createMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/users', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setCreatedCredentials({
        username: res.user.username,
        fullName: res.user.fullName,
        defaultPassword: res.defaultPassword,
      });
      invalidateUsers();
    },
    onError: (err) => setFormError(err.message),
  });

  const editMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      apiRequest(`/users/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setEditingUser(null);
      showToast('Đã cập nhật thông tin nhân sự.');
      invalidateUsers();
    },
    onError: (err) => setFormError(err.message),
  });

  const toggleLockMutation = useMutation({
    mutationFn: ({ id, nextStatus }) =>
      apiRequest(`/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      }),
    onSuccess: (_res, variables) => {
      showToast(
        variables.nextStatus === 'LOCKED'
          ? `Đã khóa tài khoản ${variables.username}.`
          : `Đã mở khóa tài khoản ${variables.username}.`,
      );
      invalidateUsers();
    },
    onError: (err) => showToast(err.message),
  });

  const resetPasswordMutation = useMutation({
    mutationFn: ({ id, defaultPassword }) =>
      apiRequest(`/users/${id}/reset-password`, {
        method: 'POST',
        body: JSON.stringify({ defaultPassword }),
      }),
    onSuccess: (res) => {
      setResetResult({
        username: res.user.username,
        defaultPassword: res.defaultPassword,
      });
      invalidateUsers();
    },
    onError: (err) => setFormError(err.message),
  });

  const handleCopy = (id, text) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const renderSecurityBadge = (u) => {
    if (u.status === 'LOCKED') {
      return <Badge variant="destructive">Đã khóa truy cập</Badge>;
    }
    if (u.mustChangePassword) {
      return <Badge variant="warning">Chưa đổi mật khẩu đầu</Badge>;
    }
    return <Badge variant="success">Đang hoạt động</Badge>;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Quản lý Nhân sự &amp; Cấp Tài khoản
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Khởi tạo tài khoản, phân vai trò phòng ban và kiểm soát quyền truy cập hệ thống nội bộ.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setFormError('');
            setCreatedCredentials(null);
            setCreateForm({
              fullName: '',
              username: '',
              phone: '',
              role: 'SALE',
              defaultPassword: 'User@1234',
            });
            setCreateOpen(true);
          }}
        >
          <UserPlus className="h-4 w-4" />
          <span>+ Cấp tài khoản mới</span>
        </Button>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Tổng nhân sự hệ thống" value={`${stats.total} tài khoản`} />
        <SummaryCard dot="bg-emerald-500" label="Đang hoạt động" value={`${stats.active} tài khoản`} />
        <SummaryCard dot="bg-amber-500" label="Chờ đổi mật khẩu lần đầu" value={`${stats.pendingFirstChange} tài khoản`} />
        <SummaryCard dot="bg-red-500" label="Đã khóa / Nghỉ việc" value={`${stats.locked} tài khoản`} />
      </div>

      {/* Filter & Table Card */}
      <Card>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Tìm theo họ tên, tên đăng nhập hoặc SĐT"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-slate-50/50 pl-9"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-[170px]">
                <SelectValue placeholder="Tất cả vai trò" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả vai trò</SelectItem>
                <SelectItem value="ADMIN">Giám đốc</SelectItem>
                <SelectItem value="SALE">Sale</SelectItem>
                <SelectItem value="DIEU_HANH">Điều hành</SelectItem>
                <SelectItem value="KE_TOAN">Kế toán</SelectItem>
                <SelectItem value="QUAN_LY">Quản lý chung</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[190px]">
                <SelectValue placeholder="Tất cả trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                <SelectItem value="ACTIVE">Đang hoạt động</SelectItem>
                <SelectItem value="PENDING_PASSWORD">Chưa đổi mật khẩu đầu</SelectItem>
                <SelectItem value="LOCKED">Đã khóa truy cập</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Nhân viên</TableHead>
              <TableHead>Tên đăng nhập (Username)</TableHead>
              <TableHead>Vai trò</TableHead>
              <TableHead>Trạng thái bảo mật</TableHead>
              <TableHead>Lần đăng nhập cuối</TableHead>
              <TableHead className="pr-5 text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Đang tải danh sách nhân sự...
                </TableCell>
              </TableRow>
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Không tìm thấy nhân sự phù hợp bộ lọc.
                </TableCell>
              </TableRow>
            ) : (
              users.map((u) => {
                const roleMeta = ROLE_META[u.role] || ROLE_META.QUAN_LY;
                return (
                  <TableRow key={u.id}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback className={roleMeta.avatarClass}>
                            {getInitials(u.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-semibold text-foreground">{u.fullName}</p>
                          <p className="text-xs text-muted-foreground tabular-nums">
                            {u.phone || 'Chưa cập nhật SĐT'}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="inline-flex items-center gap-2 font-mono text-xs font-medium text-slate-700">
                        <span>{u.username}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground"
                          title="Sao chép username"
                          onClick={() => handleCopy(u.id, u.username)}
                        >
                          {copiedId === u.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Badge variant={ROLE_BADGE_VARIANT[u.role] || 'secondary'}>
                        {roleMeta.label}
                      </Badge>
                    </TableCell>

                    <TableCell>{renderSecurityBadge(u)}</TableCell>

                    <TableCell className="text-xs text-muted-foreground">
                      {formatLastLogin(u.lastLoginAt)}
                    </TableCell>

                    <TableCell className="pr-5 text-right">
                      {u.isRoot ? (
                        <span className="text-xs font-medium text-muted-foreground">
                          Tài khoản Root
                        </span>
                      ) : (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Cấp lại mật khẩu mặc định"
                            onClick={() => {
                              setFormError('');
                              setResetResult(null);
                              setResetPasswordVal('User@1234');
                              setResetTarget(u);
                            }}
                          >
                            <KeyRound className="h-4 w-4 text-slate-500" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title="Chỉnh sửa thông tin & vai trò"
                            onClick={() => {
                              setFormError('');
                              setEditingUser(u);
                              setEditForm({
                                fullName: u.fullName,
                                phone: u.phone || '',
                                role: u.role,
                              });
                            }}
                          >
                            <Pencil className="h-4 w-4 text-slate-500" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            title={
                              u.status === 'LOCKED'
                                ? 'Mở khóa tài khoản'
                                : 'Khóa tài khoản'
                            }
                            onClick={() =>
                              toggleLockMutation.mutate({
                                id: u.id,
                                username: u.username,
                                nextStatus:
                                  u.status === 'LOCKED' ? 'ACTIVE' : 'LOCKED',
                              })
                            }
                            className={
                              u.status === 'LOCKED'
                                ? 'text-red-600 hover:bg-red-50'
                                : 'text-slate-500 hover:bg-red-50 hover:text-red-600'
                            }
                          >
                            {u.status === 'LOCKED' ? (
                              <Unlock className="h-4 w-4" />
                            ) : (
                              <Lock className="h-4 w-4" />
                            )}
                          </Button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      {/* Create User Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cấp tài khoản nhân sự mới</DialogTitle>
            <DialogDescription>
              Nhân viên sẽ bắt buộc đổi mật khẩu ở lần đăng nhập đầu tiên.
            </DialogDescription>
          </DialogHeader>

          {createdCredentials ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <p className="text-xs font-bold text-emerald-800 uppercase">
                  Khởi tạo tài khoản thành công
                </p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {createdCredentials.fullName}
                </p>
                <div className="mt-3 space-y-1.5 rounded-lg bg-white p-3 text-xs ring-1 ring-emerald-200">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tên đăng nhập:</span>
                    <span className="font-mono font-bold text-foreground">
                      {createdCredentials.username}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Mật khẩu mặc định:</span>
                    <span className="font-mono font-bold text-primary">
                      {createdCredentials.defaultPassword}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-emerald-700">
                  Hãy gửi thông tin này cho nhân viên. Hệ thống sẽ yêu cầu đổi mật khẩu ngay khi đăng nhập.
                </p>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `Tài khoản ERP My Quy Nhơn:\nUsername: ${createdCredentials.username}\nMật khẩu mặc định: ${createdCredentials.defaultPassword}`,
                    );
                    showToast('Đã sao chép thông tin đăng nhập!');
                  }}
                >
                  <Copy className="h-3.5 w-3.5" />
                  Sao chép gửi nhân viên
                </Button>
                <Button type="button" size="sm" onClick={() => setCreateOpen(false)}>
                  Đóng
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFormError('');
                createMutation.mutate(createForm);
              }}
              className="space-y-3.5"
            >
              {formError && <Alert variant="destructive">{formError}</Alert>}

              <div className="space-y-1">
                <Label>Họ và tên nhân viên *</Label>
                <Input
                  type="text"
                  required
                  placeholder="VD: Nguyễn Thị Lan"
                  value={createForm.fullName}
                  onChange={(e) =>
                    setCreateForm({ ...createForm, fullName: e.target.value })
                  }
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Tên đăng nhập *</Label>
                  <Input
                    type="text"
                    required
                    placeholder="VD: sale.lan"
                    className="font-mono"
                    value={createForm.username}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, username: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>Số điện thoại</Label>
                  <Input
                    type="text"
                    placeholder="0905 xxx xxx"
                    value={createForm.phone}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, phone: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>Vai trò phòng ban (RBAC) *</Label>
                <Select
                  value={createForm.role}
                  onValueChange={(val) =>
                    setCreateForm({ ...createForm, role: val })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STAFF_ROLE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label>Mật khẩu mặc định khởi tạo</Label>
                <Input
                  type="text"
                  required
                  className="font-mono"
                  value={createForm.defaultPassword}
                  onChange={(e) =>
                    setCreateForm({
                      ...createForm,
                      defaultPassword: e.target.value,
                    })
                  }
                />
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCreateOpen(false)}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Đang tạo...' : 'Khởi tạo tài khoản'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit User Dialog */}
      <Dialog
        open={Boolean(editingUser)}
        onOpenChange={(val) => !val && setEditingUser(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Cập nhật nhân sự ({editingUser?.username})
            </DialogTitle>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFormError('');
              editMutation.mutate({ id: editingUser.id, payload: editForm });
            }}
            className="space-y-3.5"
          >
            {formError && <Alert variant="destructive">{formError}</Alert>}
            <div className="space-y-1">
              <Label>Họ và tên</Label>
              <Input
                type="text"
                required
                value={editForm.fullName}
                onChange={(e) =>
                  setEditForm({ ...editForm, fullName: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Số điện thoại</Label>
              <Input
                type="text"
                value={editForm.phone}
                onChange={(e) =>
                  setEditForm({ ...editForm, phone: e.target.value })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Vai trò phòng ban</Label>
              <Select
                value={editForm.role}
                onValueChange={(val) =>
                  setEditForm({ ...editForm, role: val })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STAFF_ROLE_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingUser(null)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={editMutation.isPending}>
                {editMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog
        open={Boolean(resetTarget)}
        onOpenChange={(val) => !val && setResetTarget(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cấp lại mật khẩu mặc định</DialogTitle>
          </DialogHeader>

          {resetResult ? (
            <div className="space-y-4">
              <Alert variant="warning" className="flex-col items-start">
                <p className="font-bold">Đã đặt lại mật khẩu thành công!</p>
                <p>
                  Tài khoản <strong className="font-mono">{resetResult.username}</strong> đã chuyển về trạng thái{' '}
                  <strong>Chưa đổi mật khẩu đầu</strong>.
                </p>
                <p className="font-mono text-sm font-bold text-foreground">
                  Mật khẩu mới: {resetResult.defaultPassword}
                </p>
              </Alert>
              <DialogFooter>
                <Button type="button" onClick={() => setResetTarget(null)}>
                  Đóng
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setFormError('');
                resetPasswordMutation.mutate({
                  id: resetTarget.id,
                  defaultPassword: resetPasswordVal,
                });
              }}
              className="space-y-3.5"
            >
              {formError && <Alert variant="destructive">{formError}</Alert>}
              <p className="text-xs text-muted-foreground">
                Cấp mật khẩu mặc định mới cho{' '}
                <strong className="text-foreground">
                  {resetTarget?.fullName}
                </strong>{' '}
                ({resetTarget?.username}). Nhân viên sẽ phải đổi mật khẩu khi đăng nhập lại.
              </p>
              <div className="space-y-1">
                <Label>Mật khẩu mặc định mới</Label>
                <Input
                  type="text"
                  required
                  className="font-mono"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setResetTarget(null)}
                >
                  Hủy
                </Button>
                <Button type="submit" disabled={resetPasswordMutation.isPending}>
                  {resetPasswordMutation.isPending
                    ? 'Đang xử lý...'
                    : 'Xác nhận cấp lại'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SummaryCard({ dot, label, value }) {
  return (
    <Card>
      <CardContent className="px-5 py-4">
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          {dot && <span className={`h-2 w-2 rounded-full ${dot}`} />}
          <span>{label}</span>
        </div>
        <p className="mt-2 text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
