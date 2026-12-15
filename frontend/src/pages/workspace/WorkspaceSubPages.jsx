import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRight, CheckCircle2, Plus, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CurrencyInput } from '@/components/ui/currency-input';
import {
  Dialog,
  DialogContent,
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
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatVND } from '@/lib/currency';
import { queryKeys } from '@/lib/queryClient';

export function WorkspaceLeadsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [toast, setToast] = useState('');

  const { data: leads = [] } = useQuery({
    queryKey: queryKeys.leads,
    queryFn: () => apiRequest('/leads'),
  });

  const convertMutation = useMutation({
    mutationFn: (leadId) =>
      apiRequest(`/leads/${leadId}/convert`, { method: 'POST' }),
    onSuccess: () => {
      setToast('Đã chốt Lead thành Booking tại khâu Chốt khách!');
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.bookings });
      qc.invalidateQueries({ queryKey: queryKeys.executiveDashboard });
      setTimeout(() => navigate('/workspace'), 900);
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ leadId, status }) =>
      apiRequest(`/leads/${leadId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.leads });
    },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          {user?.role === 'SALE'
            ? 'Danh sách Lead được Giám đốc phân bổ cho bạn'
            : 'Giám sát Lead toàn hệ thống'}
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          {user?.role === 'SALE'
            ? 'Bạn chỉ nhìn thấy các khách hàng tiềm năng thuộc phạm vi phụ trách của mình.'
            : 'Theo dõi tình trạng chăm sóc Lead của đội ngũ Sale.'}
        </p>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {leads.length === 0 ? (
          <Card className="col-span-2">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Chưa có Lead nào được phân bổ.
            </CardContent>
          </Card>
        ) : (
          leads.map((l) => (
            <Card key={l.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Badge variant="secondary" className="rounded-md">
                      {l.source === 'AI Chatbot' && (
                        <Sparkles className="h-3 w-3 text-indigo-600" />
                      )}
                      {l.source}
                    </Badge>
                    <h3 className="mt-2 text-base font-bold text-foreground">
                      {l.customer_name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {l.phone} · {l.pax_count} khách · Ngày đi:{' '}
                      {l.expected_date || 'Linh hoạt'}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[11px] text-muted-foreground">Dự kiến</p>
                    <p className="text-sm font-bold text-primary tabular-nums">
                      {formatVND(l.estimated_value)}
                    </p>
                  </div>
                </div>

                <p className="mt-3 text-xs text-slate-600">
                  Tour: <strong className="font-semibold">{l.tour_name || 'Theo yêu cầu'}</strong>
                </p>
                {l.notes && (
                  <p className="mt-1 text-xs italic text-muted-foreground">{l.notes}</p>
                )}

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="text-xs font-semibold text-muted-foreground">
                    Trạng thái: {l.status}
                  </span>

                  {l.status !== 'CONVERTED' ? (
                    <div className="flex items-center gap-2">
                      {l.status === 'ASSIGNED' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={statusMutation.isPending}
                          onClick={() =>
                            statusMutation.mutate({
                              leadId: l.id,
                              status: 'CONTACTED',
                            })
                          }
                        >
                          Đánh dấu Đã liên hệ
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        disabled={convertMutation.isPending}
                        onClick={() => convertMutation.mutate(l.id)}
                      >
                        Chốt → Tạo Booking
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Đã chuyển sang Kanban Chốt khách
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

export function WorkspaceRequestsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    type:
      user?.role === 'SALE'
        ? 'HOP_DONG'
        : user?.role === 'DIEU_HANH'
          ? 'TAM_UNG'
          : 'PHIEU_CHI',
    title: '',
    amount: '',
    description: '',
  });

  const { data: requests = [] } = useQuery({
    queryKey: queryKeys.approvals('ALL'),
    queryFn: () => apiRequest('/approvals'),
  });

  const createMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/approvals', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setOpen(false);
      setForm((prev) => ({ ...prev, title: '', amount: '', description: '' }));
      qc.invalidateQueries({ queryKey: queryKeys.approvalsRoot });
      qc.invalidateQueries({ queryKey: queryKeys.executiveDashboard });
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      amount: Number(form.amount),
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">
            Đề xuất trình Giám đốc phê duyệt
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Theo dõi trạng thái các phiếu chi, tạm ứng hoặc hợp đồng bạn đã gửi lên Giám đốc.
          </p>
        </div>

        <Button type="button" size="sm" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          Tạo đề xuất mới
        </Button>
      </div>

      <div className="space-y-3">
        {requests.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Bạn chưa gửi đề xuất phê duyệt nào.
            </CardContent>
          </Card>
        ) : (
          requests.map((r) => (
            <Card key={r.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-primary">
                      {r.code}
                    </span>
                    <Badge variant="secondary" className="rounded-md">
                      {r.type}
                    </Badge>
                    <Badge
                      variant={
                        r.status === 'APPROVED'
                          ? 'success'
                          : r.status === 'REJECTED'
                            ? 'destructive'
                            : 'warning'
                      }
                    >
                      {r.status === 'APPROVED'
                        ? 'Giám đốc đã duyệt'
                        : r.status === 'REJECTED'
                          ? 'Từ chối'
                          : 'Chờ Giám đốc duyệt'}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-foreground">
                    {r.title}
                  </p>
                  {r.review_note && (
                    <p className="mt-0.5 text-xs italic text-muted-foreground">
                      Phản hồi: {r.review_note}
                    </p>
                  )}
                </div>

                <div className="text-right font-bold text-foreground tabular-nums">
                  {formatVND(r.amount)}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Gửi phiếu trình Giám đốc duyệt</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label>Loại hồ sơ</Label>
              <Select
                value={form.type}
                onValueChange={(val) => setForm({ ...form, type: val })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {user?.role !== 'DIEU_HANH' && (
                    <SelectItem value="HOP_DONG">Hợp đồng</SelectItem>
                  )}
                  <SelectItem value="TAM_UNG">Tạm ứng điều tour</SelectItem>
                  <SelectItem value="PHIEU_CHI">Phiếu chi</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Tiêu đề đề xuất *</Label>
              <Input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Số tiền (VNĐ) *</Label>
              <CurrencyInput
                format
                required
                min={1000}
                value={form.amount}
                onValueChange={(val) => setForm({ ...form, amount: val })}
              />
            </div>
            <div className="space-y-1">
              <Label>Diễn giải chi tiết</Label>
              <Textarea
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Đang gửi...' : 'Gửi duyệt'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function WorkspaceFinancePage() {
  const { data: transactions = [] } = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => apiRequest('/finance/transactions'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          Sổ Thu / Chi &amp; Đối soát Kế toán
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Mọi khoản Chi đều bắt buộc qua phê duyệt của Giám đốc trước khi hạch toán.
        </p>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Ngày</TableHead>
              <TableHead>Loại</TableHead>
              <TableHead>Hạng mục</TableHead>
              <TableHead>Booking</TableHead>
              <TableHead className="pr-5 text-right">Số tiền</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {transactions.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-10 text-center text-xs text-muted-foreground"
                >
                  Chưa có giao dịch Thu / Chi nào.
                </TableCell>
              </TableRow>
            ) : (
              transactions.map((t) => (
                <TableRow key={t.id} className="text-xs">
                  <TableCell className="pl-5 text-muted-foreground tabular-nums">
                    {t.tx_date}
                  </TableCell>
                  <TableCell>
                    <Badge variant={t.tx_type === 'THU' ? 'success' : 'destructive'}>
                      {t.tx_type}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold text-foreground">{t.category}</p>
                    <p className="text-muted-foreground">{t.description}</p>
                  </TableCell>
                  <TableCell className="font-mono text-muted-foreground">
                    {t.booking_code || '—'}
                  </TableCell>
                  <TableCell
                    className={`pr-5 text-right font-bold tabular-nums ${
                      t.tx_type === 'THU' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {t.tx_type === 'THU' ? '+' : '-'}
                    {formatVND(t.amount)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

export function WorkspaceToursPage() {
  const { data: tours = [] } = useQuery({
    queryKey: queryKeys.tours,
    queryFn: () => apiRequest('/tours'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          Danh mục Sản phẩm Tour My Quy Nhơn
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          Bảng giá niêm yết &amp; lịch khởi hành phục vụ tư vấn và điều hành tour.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {tours.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Chưa có sản phẩm Tour nào trong danh mục.
            </CardContent>
          </Card>
        ) : (
          tours.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-xs font-bold text-primary">
                      {t.code}
                    </span>
                    <h3 className="mt-1 text-sm font-bold text-foreground">
                      {t.name}
                    </h3>
                  </div>
                  <span className="text-sm font-bold text-emerald-700 tabular-nums">
                    {formatVND(t.price_per_pax)}
                  </span>
                </div>
                <p className="mt-3 text-xs text-muted-foreground">
                  {t.duration} · {t.departure_schedule}
                </p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
