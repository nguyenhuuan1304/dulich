import { useQuery } from '@tanstack/react-query';
import { ArrowDownLeft, ArrowUpRight, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatVND } from '@/lib/currency';
import { queryKeys } from '@/lib/queryClient';

export function AdminReportsPage() {
  const { user } = useAuth();

  const { data: transactions = [] } = useQuery({
    queryKey: queryKeys.transactions,
    queryFn: () => apiRequest('/finance/transactions'),
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: queryKeys.auditLogs,
    queryFn: () => apiRequest('/audit-logs'),
    enabled: user?.role === 'ADMIN',
  });

  const totalThu = transactions
    .filter((t) => t.tx_type === 'THU')
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);
  const totalChi = transactions
    .filter((t) => t.tx_type === 'CHI')
    .reduce((acc, t) => acc + Number(t.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Báo cáo Tài chính, Quyết toán &amp; Nhật ký Bảo mật
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Đối soát dòng tiền Thu/Chi toàn hệ thống và kiểm tra nhật ký thao tác phân quyền RBAC.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Tổng Thu thực tế</p>
            <p className="mt-2 text-2xl font-bold text-emerald-700 tabular-nums">
              {formatVND(totalThu)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Tổng Chi đã duyệt</p>
            <p className="mt-2 text-2xl font-bold text-rose-700 tabular-nums">
              {formatVND(totalChi)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs font-medium text-muted-foreground">Số dư Lợi nhuận ròng</p>
            <p className="mt-2 text-2xl font-bold text-primary tabular-nums">
              {formatVND(totalThu - totalChi)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="FINANCE">
        <TabsList>
          <TabsTrigger value="FINANCE">Sổ quỹ Thu / Chi</TabsTrigger>
          {user?.role === 'ADMIN' && (
            <TabsTrigger value="AUDIT">
              <Shield className="h-3.5 w-3.5" />
              Nhật ký Bảo mật &amp; RBAC
            </TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="FINANCE">
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Ngày</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Hạng mục &amp; Diễn giải</TableHead>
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
                  transactions.map((tx) => (
                    <TableRow key={tx.id}>
                      <TableCell className="pl-5 text-xs text-muted-foreground tabular-nums">
                        {tx.tx_date}
                      </TableCell>
                      <TableCell>
                        {tx.tx_type === 'THU' ? (
                          <Badge variant="success">
                            <ArrowDownLeft className="h-3 w-3" />
                            Thu
                          </Badge>
                        ) : (
                          <Badge variant="destructive">
                            <ArrowUpRight className="h-3 w-3" />
                            Chi
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-semibold text-foreground">
                          {tx.category}
                        </p>
                        <p className="text-xs text-muted-foreground">{tx.description}</p>
                      </TableCell>
                      <TableCell className="font-mono text-xs text-slate-600">
                        {tx.booking_code || '—'}
                      </TableCell>
                      <TableCell
                        className={`pr-5 text-right text-xs font-bold tabular-nums ${
                          tx.tx_type === 'THU' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.tx_type === 'THU' ? '+' : '-'}
                        {formatVND(tx.amount)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </Card>
        </TabsContent>

        {user?.role === 'ADMIN' && (
          <TabsContent value="AUDIT">
            <Card>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="pl-5">Thời gian</TableHead>
                    <TableHead>Người thực hiện</TableHead>
                    <TableHead>Hành động</TableHead>
                    <TableHead>Đối tượng</TableHead>
                    <TableHead className="pr-5">Chi tiết</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log.id} className="text-xs">
                      <TableCell className="pl-5 text-muted-foreground tabular-nums">
                        {new Date(log.created_at).toLocaleString('vi-VN')}
                      </TableCell>
                      <TableCell className="font-semibold text-foreground">
                        {log.full_name || log.username || 'System'}
                      </TableCell>
                      <TableCell className="font-mono text-[11px] font-semibold text-primary">
                        {log.action}
                      </TableCell>
                      <TableCell className="font-mono text-muted-foreground">
                        {log.target}
                      </TableCell>
                      <TableCell className="pr-5 text-muted-foreground">
                        {log.detail}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}
