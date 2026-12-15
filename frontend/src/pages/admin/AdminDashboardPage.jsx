import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Check,
  Clock,
  DollarSign,
  FileCheck2,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { apiRequest } from '@/lib/api';
import { formatCompactVND, formatVND } from '@/lib/currency';
import { queryKeys } from '@/lib/queryClient';

const APPROVAL_TYPE_LABEL = {
  PHIEU_CHI: { label: 'Phiếu chi', variant: 'destructive' },
  HOP_DONG: { label: 'Hợp đồng', variant: 'info' },
  TAM_UNG: { label: 'Tạm ứng', variant: 'warning' },
};

export function AdminDashboardPage() {
  const qc = useQueryClient();
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [toast, setToast] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.executiveDashboard,
    queryFn: () => apiRequest('/dashboard/executive'),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ approvalId, decision }) =>
      apiRequest(`/approvals/${approvalId}/review`, {
        method: 'PATCH',
        body: JSON.stringify({
          decision,
          reviewNote:
            decision === 'APPROVED'
              ? 'Duyệt nhanh từ Executive Dashboard'
              : 'Từ chối từ Executive Dashboard',
        }),
      }),
    onSuccess: (_res, variables) => {
      setToast(
        variables.decision === 'APPROVED'
          ? 'Đã phê duyệt và cập nhật sổ tài chính.'
          : 'Đã từ chối đề xuất.',
      );
      setTimeout(() => setToast(''), 3000);
      qc.invalidateQueries({ queryKey: queryKeys.executiveDashboard });
      qc.invalidateQueries({ queryKey: queryKeys.approvalsRoot });
      qc.invalidateQueries({ queryKey: queryKeys.transactions });
      qc.invalidateQueries({ queryKey: queryKeys.bookings });
    },
  });

  if (isLoading || !data) {
    return (
      <div className="py-20 text-center text-sm text-muted-foreground">
        Đang tải dữ liệu điều hành Giám đốc...
      </div>
    );
  }

  const maxChartVal = Math.max(
    100_000_000,
    ...data.monthlySeries.map((m) => Math.max(m.revenue, m.expense, m.profit)),
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Executive Dashboard &amp; Approval Center
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi doanh thu, biên lợi nhuận thực tế, phê duyệt nhanh tài chính/hợp đồng và hiệu suất đội Sale.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button variant="outline" size="sm" asChild>
            <Link to="/admin/leads">
              Phân bổ Lead ({data.leadStats.unassigned} chờ)
            </Link>
          </Button>
          <Button size="sm" asChild>
            <Link to="/admin/approvals">
              <FileCheck2 className="h-4 w-4" />
              <span>Mở Trung tâm Phê duyệt ({data.approvalCounts.totalPending})</span>
            </Link>
          </Button>
        </div>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}

      {/* 4 Executive KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          title="Tổng Doanh thu ghi nhận"
          value={formatCompactVND(data.kpis.totalRevenue)}
          sub={formatVND(data.kpis.totalRevenue)}
          icon={DollarSign}
          accent="bg-sky-50 text-primary"
        />
        <KpiCard
          title="Tổng Chi phí vận hành"
          value={formatCompactVND(data.kpis.totalExpense)}
          sub={formatVND(data.kpis.totalExpense)}
          icon={Wallet}
          accent="bg-amber-50 text-amber-700"
        />
        <KpiCard
          title="Lợi nhuận ròng"
          value={formatCompactVND(data.kpis.netProfit)}
          sub={`Biên lợi nhuận ${data.kpis.profitMargin}%`}
          icon={TrendingUp}
          accent="bg-emerald-50 text-emerald-700"
        />
        <KpiCard
          title="Hồ sơ chờ Giám đốc duyệt"
          value={`${data.approvalCounts.totalPending} phiếu`}
          sub={`Tổng giá trị: ${formatCompactVND(data.approvalCounts.pendingAmount)}`}
          icon={Clock}
          accent="bg-orange-50 text-orange-600"
        />
      </div>

      {/* Main Grid: Revenue/Profit Chart + Quick Approval Center */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>Biểu đồ Doanh thu, Chi phí &amp; Lợi nhuận</CardTitle>
              <CardDescription className="mt-0.5">
                Cập nhật tự động từ phiếu thu &amp; phiếu chi đã phê duyệt
              </CardDescription>
            </div>
            <div className="flex items-center gap-4 text-[11px] font-medium text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-primary" />
                Doanh thu
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" />
                Chi phí
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" />
                Lợi nhuận
              </span>
            </div>
          </CardHeader>

          <CardContent>
            {data.monthlySeries.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border text-xs text-muted-foreground">
                Chưa có giao dịch Thu / Chi theo tháng để hiển thị biểu đồ.
              </div>
            ) : (
              <>
                <div className="relative flex h-64 items-end justify-between gap-3 border-b border-border px-2 pt-6">
                  {data.monthlySeries.map((m, idx) => {
                    const revH = Math.max(8, Math.round((m.revenue / maxChartVal) * 185));
                    const expH = Math.max(8, Math.round((m.expense / maxChartVal) * 185));
                    const profH = Math.max(
                      6,
                      Math.round((Math.max(0, m.profit) / maxChartVal) * 185),
                    );
                    return (
                      <div
                        key={m.month}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="group relative flex flex-1 flex-col items-center"
                      >
                        {hoveredIdx === idx && (
                          <div className="absolute -top-14 z-10 w-44 rounded-xl bg-slate-900 px-3 py-2 text-[11px] text-white shadow-lg">
                            <p className="font-bold text-sky-300">{m.label}</p>
                            <p>Thu: {formatCompactVND(m.revenue)}</p>
                            <p>Chi: {formatCompactVND(m.expense)}</p>
                            <p className="font-semibold text-emerald-300">
                              Lãi: {formatCompactVND(m.profit)}
                            </p>
                          </div>
                        )}

                        <div className="flex items-end gap-1.5">
                          <div
                            style={{ height: `${revH}px` }}
                            className="w-3.5 rounded-t-md bg-primary transition-all group-hover:bg-primary/85 sm:w-4"
                          />
                          <div
                            style={{ height: `${expH}px` }}
                            className="w-3.5 rounded-t-md bg-amber-400 transition-all group-hover:bg-amber-500 sm:w-4"
                          />
                          <div
                            style={{ height: `${profH}px` }}
                            className="w-3.5 rounded-t-md bg-emerald-500 transition-all group-hover:bg-emerald-600 sm:w-4"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex justify-between px-2 text-xs font-semibold text-muted-foreground">
                  {data.monthlySeries.map((m) => (
                    <div key={m.month} className="flex-1 text-center">
                      {m.label}
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="flex flex-col lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Bộ đếm Duyệt nhanh</CardTitle>
              <CardDescription className="mt-0.5">
                Phiếu chi, hợp đồng &amp; tạm ứng đang chờ
              </CardDescription>
            </div>
            <Link
              to="/admin/approvals"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Xem tất cả
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col gap-4">
            <div className="grid grid-cols-3 gap-2.5">
              <CounterPill
                label="Phiếu chi"
                count={data.approvalCounts.phieuChiPending}
                tone="bg-rose-50 text-rose-700 border-rose-200"
              />
              <CounterPill
                label="Hợp đồng"
                count={data.approvalCounts.hopDongPending}
                tone="bg-sky-50 text-sky-700 border-sky-200"
              />
              <CounterPill
                label="Tạm ứng"
                count={data.approvalCounts.tamUngPending}
                tone="bg-amber-50 text-amber-700 border-amber-200"
              />
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto">
              {data.pendingApprovals.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted-foreground">
                  Tuyệt vời! Không còn hồ sơ nào chờ phê duyệt.
                </div>
              ) : (
                data.pendingApprovals.map((item) => {
                  const badge =
                    APPROVAL_TYPE_LABEL[item.type] || APPROVAL_TYPE_LABEL.PHIEU_CHI;
                  const isBusy =
                    reviewMutation.isPending &&
                    reviewMutation.variables?.approvalId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-border bg-slate-50/50 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge variant={badge.variant} className="text-[10px]">
                              {badge.label}
                            </Badge>
                            <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                              {item.code}
                            </span>
                          </div>
                          <p className="mt-1.5 line-clamp-1 text-xs font-bold text-foreground">
                            {item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Đề xuất: {item.requester_name} ·{' '}
                            <strong className="text-foreground">
                              {formatVND(item.amount)}
                            </strong>
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            disabled={isBusy}
                            title="Duyệt ngay"
                            onClick={() =>
                              reviewMutation.mutate({
                                approvalId: item.id,
                                decision: 'APPROVED',
                              })
                            }
                            className="h-7 w-7 bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            disabled={isBusy}
                            title="Từ chối"
                            onClick={() =>
                              reviewMutation.mutate({
                                approvalId: item.id,
                                decision: 'REJECTED',
                              })
                            }
                            className="h-7 w-7 border-red-200 text-red-600 hover:bg-red-50"
                          >
                            <X className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom Grid: Lead Allocation Summary & Sale Leaderboard */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Phễu Lead &amp; Điều phối Sale</CardTitle>
            <Link
              to="/admin/leads"
              className="text-xs font-semibold text-primary hover:underline"
            >
              Phân bổ ngay →
            </Link>
          </CardHeader>

          <CardContent className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-secondary p-3.5">
              <p className="text-xs text-muted-foreground">Tổng Lead tiếp nhận</p>
              <p className="mt-1 text-xl font-bold text-foreground">
                {data.leadStats.total}
              </p>
            </div>
            <div className="rounded-xl bg-orange-50 p-3.5">
              <p className="text-xs text-orange-700">Chưa phân bổ Sale</p>
              <p className="mt-1 text-xl font-bold text-orange-700">
                {data.leadStats.unassigned}
              </p>
            </div>
            <div className="rounded-xl bg-sky-50 p-3.5">
              <p className="text-xs text-sky-700">Sale đang chăm sóc</p>
              <p className="mt-1 text-xl font-bold text-sky-700">
                {data.leadStats.inProgress}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-3.5">
              <p className="text-xs text-emerald-700">Đã chốt thành Tour</p>
              <p className="mt-1 text-xl font-bold text-emerald-700">
                {data.leadStats.converted}
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader className="flex-row items-center gap-2 space-y-0">
            <Users className="h-4 w-4 text-primary" />
            <CardTitle>Hiệu suất Kinh doanh (Đội ngũ Sale)</CardTitle>
          </CardHeader>

          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nhân viên Sale</TableHead>
                  <TableHead className="text-center">Lead được giao</TableHead>
                  <TableHead className="text-center">Số Booking</TableHead>
                  <TableHead className="text-right">Tổng doanh số chốt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.salePerformance.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="py-8 text-center text-xs text-muted-foreground"
                    >
                      Chưa có nhân viên Sale nào được tạo.
                    </TableCell>
                  </TableRow>
                ) : (
                  data.salePerformance.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="py-2.5">
                        <p className="text-xs font-semibold text-foreground">{s.fullName}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {s.username}
                        </p>
                      </TableCell>
                      <TableCell className="py-2.5 text-center text-xs font-semibold">
                        {s.assignedLeadCount}
                      </TableCell>
                      <TableCell className="py-2.5 text-center text-xs font-semibold">
                        {s.bookingCount}
                      </TableCell>
                      <TableCell className="py-2.5 text-right text-xs font-bold text-primary tabular-nums">
                        {formatVND(s.totalSalesValue)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({ title, value, sub, icon: Icon, accent }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-muted-foreground">{title}</p>
          <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}>
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <p className="mt-3 text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {value}
        </p>
        <p className="mt-1 text-[11px] font-medium text-muted-foreground tabular-nums">{sub}</p>
      </CardContent>
    </Card>
  );
}

function CounterPill({ label, count, tone }) {
  return (
    <div className={`rounded-xl border px-3 py-2 text-center ${tone}`}>
      <p className="text-lg font-extrabold tabular-nums">{count}</p>
      <p className="text-[11px] font-semibold">{label}</p>
    </div>
  );
}
