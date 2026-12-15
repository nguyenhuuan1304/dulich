import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Sparkles, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { CurrencyInput } from '@/components/ui/currency-input';
import { DatePicker } from '@/components/ui/date-picker';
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
import { apiRequest } from '@/lib/api';
import { formatVND } from '@/lib/currency';
import { queryKeys } from '@/lib/queryClient';

const LEAD_STATUS = {
  NEW: { label: 'Mới chưa giao', variant: 'warning' },
  ASSIGNED: { label: 'Đã giao Sale', variant: 'info' },
  CONTACTED: { label: 'Đang tư vấn', variant: 'purple' },
  CONVERTED: { label: 'Đã chốt Tour', variant: 'success' },
  LOST: { label: 'Không chốt', variant: 'secondary' },
};

export function AdminLeadsPage() {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [form, setForm] = useState({
    customerName: '',
    phone: '',
    source: 'AI Chatbot',
    interestedTourId: 'NONE',
    paxCount: 4,
    expectedDate: '2026-12-28',
    estimatedValue: 12000000,
    assignedSaleId: 'NONE',
    notes: '',
  });

  const { data: leads = [], isLoading } = useQuery({
    queryKey: queryKeys.leads,
    queryFn: () => apiRequest('/leads'),
  });

  const { data: sales = [] } = useQuery({
    queryKey: queryKeys.sales,
    queryFn: () => apiRequest('/users/sales'),
  });

  const { data: tours = [] } = useQuery({
    queryKey: queryKeys.tours,
    queryFn: () => apiRequest('/tours'),
  });

  const assignMutation = useMutation({
    mutationFn: ({ leadId, saleId }) =>
      apiRequest(`/leads/${leadId}/assign`, {
        method: 'PATCH',
        body: JSON.stringify({
          saleId: saleId && saleId !== 'UNASSIGNED' ? Number(saleId) : null,
        }),
      }),
    onSuccess: () => {
      setToast('Đã cập nhật phân bổ Lead cho nhân viên Sale.');
      setTimeout(() => setToast(''), 2500);
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.executiveDashboard });
    },
  });

  const createMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/leads', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setToast('Đã tiếp nhận Lead mới vào hệ thống.');
      setTimeout(() => setToast(''), 2500);
      qc.invalidateQueries({ queryKey: queryKeys.leads });
      qc.invalidateQueries({ queryKey: queryKeys.executiveDashboard });
    },
  });

  const handleCreateLead = (e) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      paxCount: Number(form.paxCount),
      estimatedValue: Number(form.estimatedValue),
      interestedTourId:
        form.interestedTourId && form.interestedTourId !== 'NONE'
          ? Number(form.interestedTourId)
          : undefined,
      assignedSaleId:
        form.assignedSaleId && form.assignedSaleId !== 'NONE'
          ? Number(form.assignedSaleId)
          : undefined,
    });
  };

  const unassignedCount = leads.filter((l) => !l.assigned_sale_id).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Quản lý Lead Tổng &amp; Phân bổ Sale
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Tập hợp khách hàng tiềm năng từ AI Chatbot, Fanpage, Zalo OA và điều phối trực tiếp cho từng nhân viên Sale.
          </p>
        </div>

        <Button type="button" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Tiếp nhận Lead mới</span>
        </Button>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Tổng Lead hệ thống</p>
            <p className="mt-1 text-xl font-bold text-foreground">{leads.length}</p>
          </CardContent>
        </Card>
        <Card className="border-orange-200 bg-orange-50/60">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-orange-700">Chưa phân bổ Sale</p>
            <p className="mt-1 text-xl font-bold text-orange-700">{unassignedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Đội ngũ Sale khả dụng</p>
            <p className="mt-1 text-xl font-bold text-foreground">{sales.length} nhân sự</p>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50/50">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-emerald-700">Đã chốt thành Booking</p>
            <p className="mt-1 text-xl font-bold text-emerald-700">
              {leads.filter((l) => l.status === 'CONVERTED').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-5">Khách hàng</TableHead>
              <TableHead>Nguồn Lead</TableHead>
              <TableHead>Nhu cầu Tour &amp; Ngày đi</TableHead>
              <TableHead>Giá trị dự kiến</TableHead>
              <TableHead>Trạng thái</TableHead>
              <TableHead className="pr-5">Phân bổ cho Sale</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Đang tải danh sách Lead...
                </TableCell>
              </TableRow>
            ) : leads.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  Chưa có Lead nào. Nhấn &ldquo;Tiếp nhận Lead mới&rdquo; để thêm dữ liệu.
                </TableCell>
              </TableRow>
            ) : (
              leads.map((lead) => {
                const st = LEAD_STATUS[lead.status] || LEAD_STATUS.NEW;
                return (
                  <TableRow key={lead.id}>
                    <TableCell className="pl-5">
                      <p className="font-semibold text-foreground">
                        {lead.customer_name}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {lead.phone} · {lead.pax_count} khách
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="rounded-lg">
                        {lead.source === 'AI Chatbot' && (
                          <Sparkles className="h-3 w-3 text-indigo-600" />
                        )}
                        {lead.source}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <p className="max-w-[230px] truncate text-xs font-medium text-foreground">
                        {lead.tour_name || 'Tư vấn tour theo yêu cầu'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Dự kiến: {lead.expected_date || 'Chưa chốt ngày'}
                      </p>
                    </TableCell>
                    <TableCell className="font-semibold text-primary tabular-nums">
                      {formatVND(lead.estimated_value)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={st.variant}>{st.label}</Badge>
                    </TableCell>
                    <TableCell className="pr-5">
                      <div className="flex items-center gap-2">
                        <UserCheck className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <Select
                          value={
                            lead.assigned_sale_id
                              ? String(lead.assigned_sale_id)
                              : 'UNASSIGNED'
                          }
                          onValueChange={(val) =>
                            assignMutation.mutate({ leadId: lead.id, saleId: val })
                          }
                          disabled={lead.status === 'CONVERTED'}
                        >
                          <SelectTrigger className="w-[210px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="UNASSIGNED">-- Chưa phân bổ --</SelectItem>
                            {sales.map((s) => (
                              <SelectItem key={s.id} value={String(s.id)}>
                                {s.fullName} ({s.username})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Tiếp nhận Lead mới</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateLead} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Tên khách / Đơn vị *</Label>
                <Input
                  type="text"
                  required
                  value={form.customerName}
                  onChange={(e) =>
                    setForm({ ...form, customerName: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Số điện thoại *</Label>
                <Input
                  type="text"
                  required
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Nguồn tiếp nhận</Label>
                <Select
                  value={form.source}
                  onValueChange={(val) => setForm({ ...form, source: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="AI Chatbot">AI Chatbot</SelectItem>
                    <SelectItem value="Facebook Fanpage">Facebook Fanpage</SelectItem>
                    <SelectItem value="Zalo OA">Zalo OA</SelectItem>
                    <SelectItem value="Website">Website</SelectItem>
                    <SelectItem value="Hotline">Hotline</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Tour quan tâm</Label>
                <Select
                  value={form.interestedTourId}
                  onValueChange={(val) =>
                    setForm({ ...form, interestedTourId: val })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="NONE">-- Chọn sản phẩm tour --</SelectItem>
                    {tours.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Số khách</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.paxCount}
                  onChange={(e) =>
                    setForm({ ...form, paxCount: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Ngày đi dự kiến</Label>
                <DatePicker
                  value={form.expectedDate}
                  onChange={(val) =>
                    setForm({ ...form, expectedDate: val })
                  }
                  placeholder="Chọn ngày đi"
                />
              </div>
              <div className="space-y-1">
                <Label>Giá trị dự kiến (VNĐ)</Label>
                <CurrencyInput
                  format
                  min={0}
                  value={form.estimatedValue}
                  onValueChange={(val) =>
                    setForm({ ...form, estimatedValue: val })
                  }
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Phân bổ ngay cho Sale (Tùy chọn)</Label>
              <Select
                value={form.assignedSaleId}
                onValueChange={(val) =>
                  setForm({ ...form, assignedSaleId: val })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">-- Để Giám đốc phân bổ sau --</SelectItem>
                  {sales.map((s) => (
                    <SelectItem key={s.id} value={String(s.id)}>
                      {s.fullName} ({s.username})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
                {createMutation.isPending ? 'Đang lưu...' : 'Lưu Lead'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
