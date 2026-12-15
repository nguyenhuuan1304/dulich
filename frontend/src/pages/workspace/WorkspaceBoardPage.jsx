import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  FileText,
  Kanban,
  List,
  Plus,
  Send,
  Users,
  Wallet,
} from 'lucide-react';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, STAGE_META } from '@/lib/api';
import { formatVND } from '@/lib/currency';
import { queryKeys } from '@/lib/queryClient';

const WORKFLOW_COLUMNS = [
  'CHOT_KHACH',
  'DIEU_TOUR',
  'THU_CHI',
  'XUAT_HOA_DON',
];

const CONTRACT_STATUS_BADGE = {
  DRAFT: { label: 'HĐ Nháp', variant: 'secondary' },
  PENDING_APPROVAL: { label: 'Chờ GĐ duyệt HĐ', variant: 'warning' },
  APPROVED: { label: 'HĐ Đã duyệt', variant: 'success' },
  REJECTED: { label: 'HĐ Bị từ chối', variant: 'destructive' },
};

export function WorkspaceBoardPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [viewMode, setViewMode] = useState('KANBAN');
  const [showCompleted, setShowCompleted] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const [editFields, setEditFields] = useState({});
  const [paymentAmount, setPaymentAmount] = useState('');
  const [voucherForm, setVoucherForm] = useState({
    type: 'PHIEU_CHI',
    title: '',
    amount: '',
    description: '',
  });
  const [invoiceInput, setInvoiceInput] = useState('');

  const [newBooking, setNewBooking] = useState({
    tourId: 'NONE',
    customerName: '',
    customerPhone: '',
    paxCount: 4,
    departureDate: '2026-12-26',
    totalAmount: 15000000,
    depositAmount: 5000000,
    notes: '',
  });

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: queryKeys.bookings,
    queryFn: () => apiRequest('/bookings'),
  });

  const { data: tours = [] } = useQuery({
    queryKey: queryKeys.tours,
    queryFn: () => apiRequest('/tours'),
  });

  const selected = bookings.find((b) => b.id === selectedId) || null;

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  };

  const invalidateBookingFlow = () => {
    qc.invalidateQueries({ queryKey: queryKeys.bookings });
    qc.invalidateQueries({ queryKey: queryKeys.approvalsRoot });
    qc.invalidateQueries({ queryKey: queryKeys.transactions });
    qc.invalidateQueries({ queryKey: queryKeys.executiveDashboard });
  };

  const saveFieldsMutation = useMutation({
    mutationFn: ({ id, payload }) =>
      apiRequest(`/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      notify('Đã lưu thông tin xử lý công việc.');
      invalidateBookingFlow();
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const advanceMutation = useMutation({
    mutationFn: ({ id, targetStage, extra }) =>
      apiRequest(`/bookings/${id}/advance`, {
        method: 'POST',
        body: JSON.stringify({ targetStage, ...extra }),
      }),
    onSuccess: (_res, variables) => {
      notify(
        `Đã chuyển hồ sơ ${variables.code} sang khâu ${STAGE_META[variables.targetStage].label}.`,
      );
      invalidateBookingFlow();
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const submitApprovalMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/approvals', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (_res, variables) => {
      notify(
        variables.type === 'HOP_DONG'
          ? 'Đã gửi Hợp đồng lên Giám đốc phê duyệt.'
          : 'Đã trình phiếu chi / tạm ứng lên Giám đốc duyệt.',
      );
      if (variables.type !== 'HOP_DONG') {
        setVoucherForm((prev) => ({ ...prev, amount: '', description: '' }));
      }
      invalidateBookingFlow();
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const recordPaymentMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/finance/transactions', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setPaymentAmount('');
      notify('Đã ghi nhận khoản Thu vào sổ quỹ & hồ sơ.');
      invalidateBookingFlow();
    },
    onError: (err) => setErrorMsg(err.message),
  });

  const createBookingMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/bookings', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      notify('Đã tạo Booking mới tại khâu Chốt khách.');
      invalidateBookingFlow();
    },
  });

  const openTask = (bk) => {
    setErrorMsg('');
    setSelectedId(bk.id);
    setEditFields({
      guideName: bk.guide_name || '',
      vehicleInfo: bk.vehicle_info || '',
      hotelInfo: bk.hotel_info || '',
      depositAmount: bk.deposit_amount || 0,
      notes: bk.notes || '',
    });
    setInvoiceInput(bk.invoice_number || `VAT-2026-${String(bk.id).padStart(4, '0')}`);
    setPaymentAmount('');
    setVoucherForm({
      type: bk.stage === 'DIEU_TOUR' ? 'TAM_UNG' : 'PHIEU_CHI',
      title: `Chi phí dịch vụ ${bk.booking_code} - ${bk.customer_name}`,
      amount: '',
      description: '',
    });
  };

  const canActOnStage = (stage) => {
    if (user?.role === 'QUAN_LY' || user?.role === 'ADMIN') return true;
    if (user?.role === 'SALE') return stage === 'CHOT_KHACH';
    if (user?.role === 'DIEU_HANH') return stage === 'DIEU_TOUR';
    if (user?.role === 'KE_TOAN')
      return stage === 'THU_CHI' || stage === 'XUAT_HOA_DON';
    return false;
  };

  const handleSaveTaskFields = (e) => {
    e.preventDefault();
    setErrorMsg('');
    saveFieldsMutation.mutate({
      id: selected.id,
      payload: {
        guideName: editFields.guideName,
        vehicleInfo: editFields.vehicleInfo,
        hotelInfo: editFields.hotelInfo,
        depositAmount: Number(editFields.depositAmount || 0),
        notes: editFields.notes,
      },
    });
  };

  const handleAdvance = (targetStage, extra = {}) => {
    setErrorMsg('');
    advanceMutation.mutate({
      id: selected.id,
      code: selected.booking_code,
      targetStage,
      extra,
    });
  };

  const handleSubmitContractApproval = () => {
    setErrorMsg('');
    submitApprovalMutation.mutate({
      type: 'HOP_DONG',
      title: `Duyệt Hợp đồng ${selected.booking_code} - ${selected.customer_name}`,
      description: `Tour ${selected.tour_name || 'Theo yêu cầu'} (${selected.pax_count} khách, khởi hành ${selected.departure_date})`,
      amount: selected.total_amount,
      bookingId: selected.id,
    });
  };

  const handleRecordPayment = (e) => {
    e.preventDefault();
    setErrorMsg('');
    recordPaymentMutation.mutate({
      bookingId: selected.id,
      txType: 'THU',
      category: 'Thu tiền Tour',
      amount: Number(paymentAmount),
      description: `Thu tiền khách ${selected.customer_name} (${selected.booking_code})`,
    });
  };

  const handleRequestExpense = (e) => {
    e.preventDefault();
    setErrorMsg('');
    submitApprovalMutation.mutate({
      type: voucherForm.type,
      title: voucherForm.title,
      amount: Number(voucherForm.amount),
      description: voucherForm.description,
      bookingId: selected.id,
    });
  };

  const handleCreateBooking = (e) => {
    e.preventDefault();
    createBookingMutation.mutate({
      ...newBooking,
      tourId:
        newBooking.tourId && newBooking.tourId !== 'NONE'
          ? Number(newBooking.tourId)
          : undefined,
      paxCount: Number(newBooking.paxCount),
      totalAmount: Number(newBooking.totalAmount),
      depositAmount: Number(newBooking.depositAmount || 0),
    });
  };

  const completedBookings = bookings.filter((b) => b.stage === 'HOAN_THANH');

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            Workspace Xử lý Công việc (4 Khâu Vận hành)
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
            Phạm vi dữ liệu được lọc tự động theo phân quyền vai trò của bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={viewMode} onValueChange={setViewMode}>
            <TabsList>
              <TabsTrigger value="KANBAN">
                <Kanban className="h-3.5 w-3.5" />
                Kanban
              </TabsTrigger>
              <TabsTrigger value="LIST">
                <List className="h-3.5 w-3.5" />
                Danh sách
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            type="button"
            variant={showCompleted ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setShowCompleted(!showCompleted)}
            className={showCompleted ? 'border-teal-300 bg-teal-50 text-teal-800' : ''}
          >
            Đã hoàn thành ({completedBookings.length})
          </Button>

          {(user?.role === 'SALE' || user?.role === 'QUAN_LY') && (
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              Tạo Booking
            </Button>
          )}
        </div>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}

      {isLoading ? (
        <Card>
          <CardContent className="py-16 text-center text-sm text-muted-foreground">
            Đang tải bảng công việc...
          </CardContent>
        </Card>
      ) : viewMode === 'KANBAN' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {WORKFLOW_COLUMNS.map((stageKey) => {
            const meta = STAGE_META[stageKey];
            const items = bookings.filter((b) => b.stage === stageKey);
            const isMine = canActOnStage(stageKey);
            return (
              <div
                key={stageKey}
                className={`flex flex-col rounded-xl border border-border border-t-4 bg-slate-100/70 p-3.5 ${meta.headerAccent}`}
              >
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white text-[11px] font-bold text-slate-700 shadow-2xs">
                      {meta.step}
                    </span>
                    <h2 className="text-sm font-bold text-foreground">
                      {meta.label}
                    </h2>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {isMine && (
                      <Badge variant="info" className="rounded-md px-1.5 py-0 text-[10px]">
                        Khâu của bạn
                      </Badge>
                    )}
                    <Badge variant="outline" className="px-2 py-0 text-xs">
                      {items.length}
                    </Badge>
                  </div>
                </div>

                <div className="space-y-3">
                  {items.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300/80 bg-white/40 py-8 text-center text-xs text-muted-foreground">
                      Chưa có hồ sơ ở khâu này
                    </div>
                  ) : (
                    items.map((bk) => {
                      const cs =
                        CONTRACT_STATUS_BADGE[bk.contract_status] ||
                        CONTRACT_STATUS_BADGE.DRAFT;
                      return (
                        <button
                          key={bk.id}
                          type="button"
                          onClick={() => openTask(bk)}
                          className="w-full cursor-pointer rounded-xl border border-border bg-white p-3.5 text-left shadow-2xs transition hover:border-primary hover:shadow-sm"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[11px] font-bold text-primary">
                              {bk.booking_code}
                            </span>
                            <Badge variant={cs.variant} className="rounded-md px-2 py-0 text-[10px]">
                              {cs.label}
                            </Badge>
                          </div>

                          <p className="mt-2 text-sm font-bold text-foreground">
                            {bk.customer_name}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                            {bk.tour_name || 'Tour Quy Nhơn theo yêu cầu'}
                          </p>

                          <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" />
                              {bk.departure_date}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Users className="h-3 w-3" />
                              {bk.pax_count} khách
                            </span>
                          </div>

                          <div className="mt-2 flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Đã thu / Tổng:</span>
                            <span className="font-bold text-foreground tabular-nums">
                              {formatVND(bk.paid_amount)} / {formatVND(bk.total_amount)}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-5">Mã Booking</TableHead>
                <TableHead>Khách hàng &amp; Tour</TableHead>
                <TableHead>Khởi hành</TableHead>
                <TableHead>Khâu hiện tại</TableHead>
                <TableHead>Thanh toán</TableHead>
                <TableHead className="pr-5 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings
                .filter((b) => showCompleted || b.stage !== 'HOAN_THANH')
                .map((bk) => {
                  const st = STAGE_META[bk.stage] || STAGE_META.CHOT_KHACH;
                  return (
                    <TableRow key={bk.id}>
                      <TableCell className="pl-5 font-mono text-xs font-bold text-primary">
                        {bk.booking_code}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-foreground">{bk.customer_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {bk.tour_name || 'Tour theo yêu cầu'} · {bk.pax_count} khách
                        </p>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {bk.departure_date}
                      </TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${st.badgeClass}`}
                        >
                          {st.step}. {st.label}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs font-semibold text-foreground tabular-nums">
                        {formatVND(bk.paid_amount)} / {formatVND(bk.total_amount)}
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openTask(bk)}
                        >
                          Mở xử lý
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </Card>
      )}

      {showCompleted && viewMode === 'KANBAN' && (
        <Card className="border-teal-200 bg-teal-50/40">
          <CardContent className="p-4">
            <h3 className="mb-3 text-sm font-bold text-teal-900">
              Hồ sơ đã xuất hóa đơn &amp; hoàn thành ({completedBookings.length})
            </h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {completedBookings.map((bk) => (
                <button
                  key={bk.id}
                  type="button"
                  onClick={() => openTask(bk)}
                  className="cursor-pointer rounded-xl border border-teal-200 bg-white p-3.5 text-left hover:shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-bold text-teal-700">
                      {bk.booking_code}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      HĐ: {bk.invoice_number}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-foreground">
                    {bk.customer_name}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-700 tabular-nums">
                    {formatVND(bk.total_amount)}
                  </p>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Task Execution Dialog */}
      <Dialog
        open={Boolean(selected)}
        onOpenChange={(val) => !val && setSelectedId(null)}
      >
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2 pr-6">
                  <span className="font-mono text-xs font-bold text-primary">
                    {selected.booking_code}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      (STAGE_META[selected.stage] || STAGE_META.CHOT_KHACH)
                        .badgeClass
                    }`}
                  >
                    Khâu {(STAGE_META[selected.stage] || STAGE_META.CHOT_KHACH).step}:{' '}
                    {(STAGE_META[selected.stage] || STAGE_META.CHOT_KHACH).label}
                  </span>
                  <Badge
                    variant={
                      (
                        CONTRACT_STATUS_BADGE[selected.contract_status] ||
                        CONTRACT_STATUS_BADGE.DRAFT
                      ).variant
                    }
                  >
                    {
                      (
                        CONTRACT_STATUS_BADGE[selected.contract_status] ||
                        CONTRACT_STATUS_BADGE.DRAFT
                      ).label
                    }
                  </Badge>
                </div>
                <DialogTitle className="mt-2 text-lg">
                  {selected.customer_name}
                </DialogTitle>
                <DialogDescription>
                  {selected.customer_phone} · {selected.pax_count} khách · Khởi hành:{' '}
                  {selected.departure_date}
                </DialogDescription>
              </DialogHeader>

              {errorMsg && <Alert variant="destructive">{errorMsg}</Alert>}

              <div className="grid grid-cols-3 gap-3 rounded-xl bg-secondary p-3.5 text-xs">
                <div>
                  <p className="text-muted-foreground">Tổng giá trị Tour</p>
                  <p className="mt-0.5 text-sm font-bold text-foreground tabular-nums">
                    {formatVND(selected.total_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Đã thu thực tế</p>
                  <p className="mt-0.5 text-sm font-bold text-emerald-700 tabular-nums">
                    {formatVND(selected.paid_amount)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Còn phải thu</p>
                  <p className="mt-0.5 text-sm font-bold text-amber-700 tabular-nums">
                    {formatVND(
                      Math.max(0, selected.total_amount - selected.paid_amount),
                    )}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveTaskFields} className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Hướng dẫn viên (HDV)</Label>
                    <Input
                      type="text"
                      disabled={!canActOnStage(selected.stage)}
                      placeholder="VD: HDV Võ Thành Đạt"
                      value={editFields.guideName}
                      onChange={(e) =>
                        setEditFields({ ...editFields, guideName: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Phương tiện / Xe / Cano</Label>
                    <Input
                      type="text"
                      disabled={!canActOnStage(selected.stage)}
                      placeholder="VD: Xe 29 chỗ 77B-011.90"
                      value={editFields.vehicleInfo}
                      onChange={(e) =>
                        setEditFields({ ...editFields, vehicleInfo: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Lưu trú / Khách sạn</Label>
                    <Input
                      type="text"
                      disabled={!canActOnStage(selected.stage)}
                      placeholder="VD: Anya Hotel Quy Nhơn"
                      value={editFields.hotelInfo}
                      onChange={(e) =>
                        setEditFields({ ...editFields, hotelInfo: e.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Ghi chú vận hành</Label>
                    <Input
                      type="text"
                      disabled={!canActOnStage(selected.stage)}
                      value={editFields.notes}
                      onChange={(e) =>
                        setEditFields({ ...editFields, notes: e.target.value })
                      }
                    />
                  </div>
                </div>

                {canActOnStage(selected.stage) && (
                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      disabled={saveFieldsMutation.isPending}
                    >
                      {saveFieldsMutation.isPending
                        ? 'Đang lưu...'
                        : 'Lưu thông tin hồ sơ'}
                    </Button>
                  </div>
                )}
              </form>

              {selected.stage === 'CHOT_KHACH' && canActOnStage('CHOT_KHACH') && (
                <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
                  <p className="text-xs font-bold text-sky-900">
                    Nghiệp vụ Khâu 1 — Chốt khách &amp; Hợp đồng
                  </p>
                  <p className="mt-1 text-xs text-sky-700">
                    Trình Giám đốc duyệt hợp đồng (nếu là tour đoàn / chiết khấu) hoặc chuyển thẳng sang Điều hành khi đã đủ điều kiện.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {selected.contract_status !== 'APPROVED' &&
                      selected.contract_status !== 'PENDING_APPROVAL' && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={submitApprovalMutation.isPending}
                          onClick={handleSubmitContractApproval}
                          className="border-sky-200 text-primary"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Trình Giám đốc duyệt Hợp đồng
                        </Button>
                      )}

                    <Button
                      type="button"
                      size="sm"
                      disabled={advanceMutation.isPending}
                      onClick={() => handleAdvance('DIEU_TOUR')}
                    >
                      <span>Chuyển sang Điều tour</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              )}

              {selected.stage === 'DIEU_TOUR' && canActOnStage('DIEU_TOUR') && (
                <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-amber-900">
                        Nghiệp vụ Khâu 2 — Điều phối Tour &amp; Tạm ứng
                      </p>
                      <p className="text-xs text-amber-700">
                        Xếp HDV, xe, khách sạn, đề xuất tạm ứng (nếu cần) và chuyển Kế toán Thu/Chi.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={advanceMutation.isPending}
                      onClick={() => handleAdvance('THU_CHI')}
                      className="bg-amber-600 text-white hover:bg-amber-700"
                    >
                      <span>Chuyển sang Thu / Chi</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <form
                    onSubmit={handleRequestExpense}
                    className="grid grid-cols-1 gap-2 border-t border-amber-200/70 pt-3 sm:grid-cols-4"
                  >
                    <Input
                      type="text"
                      required
                      placeholder="Nội dung tạm ứng"
                      value={voucherForm.title}
                      onChange={(e) =>
                        setVoucherForm({ ...voucherForm, title: e.target.value })
                      }
                      className="h-8 text-xs sm:col-span-2"
                    />
                    <CurrencyInput
                      format
                      required
                      min={1000}
                      placeholder="Số tiền (VNĐ)"
                      value={voucherForm.amount}
                      onValueChange={(val) =>
                        setVoucherForm({ ...voucherForm, amount: val })
                      }
                      className="h-8 text-xs"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      disabled={submitApprovalMutation.isPending}
                      className="border-amber-300 text-amber-800 hover:bg-amber-100"
                    >
                      Trình duyệt Tạm ứng
                    </Button>
                  </form>
                </div>
              )}

              {selected.stage === 'THU_CHI' && canActOnStage('THU_CHI') && (
                <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-emerald-900">
                        Nghiệp vụ Khâu 3 — Kế toán Thu / Chi
                      </p>
                      <p className="text-xs text-emerald-700">
                        Ghi nhận tiền khách thanh toán và trình Giám đốc duyệt Phiếu chi đối tác.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      disabled={advanceMutation.isPending}
                      onClick={() => handleAdvance('XUAT_HOA_DON')}
                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <span>Chuyển sang Xuất hóa đơn</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <form
                    onSubmit={handleRecordPayment}
                    className="flex flex-wrap items-center gap-2 border-t border-emerald-200/70 pt-3"
                  >
                    <Wallet className="h-4 w-4 text-emerald-700" />
                    <CurrencyInput
                      format
                      required
                      min={1000}
                      placeholder="Nhập số tiền khách thanh toán (VNĐ)"
                      value={paymentAmount}
                      onValueChange={setPaymentAmount}
                      className="h-8 flex-1 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={recordPaymentMutation.isPending}
                      className="bg-emerald-700 text-white hover:bg-emerald-800"
                    >
                      Ghi nhận Phiếu Thu
                    </Button>
                  </form>

                  <form
                    onSubmit={handleRequestExpense}
                    className="grid grid-cols-1 gap-2 border-t border-emerald-200/70 pt-3 sm:grid-cols-4"
                  >
                    <Input
                      type="text"
                      required
                      placeholder="Nội dung phiếu chi đối tác"
                      value={voucherForm.title}
                      onChange={(e) =>
                        setVoucherForm({ ...voucherForm, title: e.target.value })
                      }
                      className="h-8 text-xs sm:col-span-2"
                    />
                    <CurrencyInput
                      format
                      required
                      min={1000}
                      placeholder="Số tiền chi (VNĐ)"
                      value={voucherForm.amount}
                      onValueChange={(val) =>
                        setVoucherForm({ ...voucherForm, amount: val })
                      }
                      className="h-8 text-xs"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      size="sm"
                      disabled={submitApprovalMutation.isPending}
                      className="border-emerald-300 text-emerald-800 hover:bg-emerald-100"
                    >
                      Trình GĐ duyệt Phiếu chi
                    </Button>
                  </form>
                </div>
              )}

              {selected.stage === 'XUAT_HOA_DON' &&
                canActOnStage('XUAT_HOA_DON') && (
                  <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4">
                    <p className="text-xs font-bold text-violet-900">
                      Nghiệp vụ Khâu 4 — Xuất Hóa đơn VAT &amp; Quyết toán
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <FileText className="h-4 w-4 text-violet-700" />
                      <Input
                        type="text"
                        required
                        placeholder="Số hóa đơn VAT (VD: VAT-2026-0104)"
                        value={invoiceInput}
                        onChange={(e) => setInvoiceInput(e.target.value)}
                        className="h-9 flex-1 font-mono text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        disabled={advanceMutation.isPending}
                        onClick={() =>
                          handleAdvance('HOAN_THANH', {
                            invoiceNumber: invoiceInput,
                          })
                        }
                        className="bg-violet-700 text-white hover:bg-violet-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Xuất hóa đơn &amp; Hoàn thành
                      </Button>
                    </div>
                  </div>
                )}

              {!canActOnStage(selected.stage) &&
                selected.stage !== 'HOAN_THANH' && (
                  <Alert>
                    <span>
                      Hồ sơ này đang ở khâu{' '}
                      <strong className="font-semibold">
                        {STAGE_META[selected.stage]?.label}
                      </strong>
                      . Bạn chỉ có quyền xem tiến độ ở khâu này.
                    </span>
                  </Alert>
                )}
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Create Booking Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Tạo Booking mới (Khâu Chốt khách)</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleCreateBooking} className="space-y-3">
            <div className="space-y-1">
              <Label>Sản phẩm Tour</Label>
              <Select
                value={newBooking.tourId}
                onValueChange={(val) =>
                  setNewBooking({ ...newBooking, tourId: val })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">-- Chọn tour --</SelectItem>
                  {tours.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name} ({formatVND(t.price_per_pax)})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Tên khách hàng *</Label>
                <Input
                  type="text"
                  required
                  value={newBooking.customerName}
                  onChange={(e) =>
                    setNewBooking({
                      ...newBooking,
                      customerName: e.target.value,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Số điện thoại *</Label>
                <Input
                  type="text"
                  required
                  value={newBooking.customerPhone}
                  onChange={(e) =>
                    setNewBooking({
                      ...newBooking,
                      customerPhone: e.target.value,
                    })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Số khách</Label>
                <Input
                  type="number"
                  min={1}
                  value={newBooking.paxCount}
                  onChange={(e) =>
                    setNewBooking({ ...newBooking, paxCount: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Ngày khởi hành *</Label>
                <DatePicker
                  value={newBooking.departureDate}
                  onChange={(val) =>
                    setNewBooking({
                      ...newBooking,
                      departureDate: val,
                    })
                  }
                  placeholder="Chọn ngày khởi hành"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Tổng giá trị (VNĐ)</Label>
                <CurrencyInput
                  format
                  required
                  min={0}
                  value={newBooking.totalAmount}
                  onValueChange={(val) =>
                    setNewBooking({
                      ...newBooking,
                      totalAmount: val,
                    })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Tiền cọc dự kiến (VNĐ)</Label>
                <CurrencyInput
                  format
                  min={0}
                  value={newBooking.depositAmount}
                  onValueChange={(val) =>
                    setNewBooking({
                      ...newBooking,
                      depositAmount: val,
                    })
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={createBookingMutation.isPending}>
                {createBookingMutation.isPending ? 'Đang tạo...' : 'Tạo Booking'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
