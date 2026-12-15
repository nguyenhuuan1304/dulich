import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ClipboardCheck, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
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
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest, ROLE_META } from '@/lib/api';
import { formatVND } from '@/lib/currency';
import { queryKeys } from '@/lib/queryClient';

const TYPE_META = {
  PHIEU_CHI: { label: 'Phiếu chi', variant: 'destructive' },
  HOP_DONG: { label: 'Hợp đồng đoàn', variant: 'info' },
  TAM_UNG: { label: 'Tạm ứng tour', variant: 'warning' },
};

const STATUS_META = {
  PENDING: { label: 'Chờ Giám đốc duyệt', variant: 'warning' },
  APPROVED: { label: 'Đã phê duyệt', variant: 'success' },
  REJECTED: { label: 'Từ chối', variant: 'destructive' },
};

export function AdminApprovalsPage() {
  const qc = useQueryClient();
  const [statusTab, setStatusTab] = useState('ALL');
  const [reviewModal, setReviewModal] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [toast, setToast] = useState('');

  const { data: items = [], isLoading } = useQuery({
    queryKey: queryKeys.approvals(statusTab),
    queryFn: () => {
      const qs = statusTab !== 'ALL' ? `?status=${statusTab}` : '';
      return apiRequest(`/approvals${qs}`);
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, decision, note }) =>
      apiRequest(`/approvals/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reviewNote: note }),
      }),
    onSuccess: (_res, variables) => {
      setToast(
        variables.decision === 'APPROVED'
          ? `Đã phê duyệt ${variables.code}.`
          : `Đã từ chối ${variables.code}.`,
      );
      setTimeout(() => setToast(''), 3000);
      setReviewModal(null);
      setReviewNote('');
      qc.invalidateQueries({ queryKey: queryKeys.approvalsRoot });
      qc.invalidateQueries({ queryKey: queryKeys.executiveDashboard });
      qc.invalidateQueries({ queryKey: queryKeys.transactions });
      qc.invalidateQueries({ queryKey: queryKeys.bookings });
    },
  });

  const submitReview = (e) => {
    e.preventDefault();
    if (!reviewModal) return;
    reviewMutation.mutate({
      id: reviewModal.item.id,
      code: reviewModal.item.code,
      decision: reviewModal.decision,
      note: reviewNote,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Trung tâm Phê duyệt Tài chính &amp; Hợp đồng
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kiểm soát toàn bộ phiếu chi, tạm ứng điều tour và hợp đồng đoàn do các phòng ban trình duyệt.
        </p>
      </div>

      {toast && <Alert variant="success">{toast}</Alert>}

      <Tabs value={statusTab} onValueChange={setStatusTab}>
        <TabsList>
          <TabsTrigger value="ALL">Tất cả hồ sơ</TabsTrigger>
          <TabsTrigger value="PENDING">Chờ duyệt</TabsTrigger>
          <TabsTrigger value="APPROVED">Đã duyệt</TabsTrigger>
          <TabsTrigger value="REJECTED">Đã từ chối</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="space-y-3">
        {isLoading ? (
          <Card>
            <CardContent className="py-14 text-center text-sm text-muted-foreground">
              Đang tải danh sách phiếu trình duyệt...
            </CardContent>
          </Card>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="py-14 text-center text-sm text-muted-foreground">
              Không có hồ sơ nào trong trạng thái này.
            </CardContent>
          </Card>
        ) : (
          items.map((item) => {
            const typeInfo = TYPE_META[item.type] || TYPE_META.PHIEU_CHI;
            const statusInfo = STATUS_META[item.status] || STATUS_META.PENDING;
            const roleInfo = ROLE_META[item.requester_role] || ROLE_META.QUAN_LY;
            return (
              <Card key={item.id}>
                <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">
                        {item.code}
                      </span>
                      <Badge variant={typeInfo.variant}>{typeInfo.label}</Badge>
                      <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                      {item.booking_code && (
                        <Badge variant="secondary" className="font-mono">
                          {item.booking_code}
                        </Badge>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-foreground">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="text-xs text-muted-foreground">{item.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-muted-foreground">
                      <span>
                        Người trình:{' '}
                        <strong className="text-foreground">{item.requester_name}</strong>{' '}
                        <span className="text-[11px]">({roleInfo.label})</span>
                      </span>
                      <span>•</span>
                      <span className="font-bold text-primary tabular-nums">
                        Số tiền: {formatVND(item.amount)}
                      </span>
                      {item.review_note && (
                        <>
                          <span>•</span>
                          <span className="italic text-slate-600">
                            Ghi chú duyệt: {item.review_note}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {item.status === 'PENDING' ? (
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          setReviewNote('');
                          setReviewModal({ item, decision: 'APPROVED' });
                        }}
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Phê duyệt
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setReviewNote('');
                          setReviewModal({ item, decision: 'REJECTED' });
                        }}
                        className="border-red-200 text-red-600 hover:bg-red-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Từ chối
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                      <ClipboardCheck className="h-4 w-4" />
                      <span>Đã xử lý bởi {item.reviewer_name || 'Giám đốc'}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <Dialog
        open={Boolean(reviewModal)}
        onOpenChange={(val) => !val && setReviewModal(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {reviewModal?.decision === 'APPROVED'
                ? `Xác nhận phê duyệt ${reviewModal?.item.code}`
                : `Từ chối hồ sơ ${reviewModal?.item.code}`}
            </DialogTitle>
            <DialogDescription>
              {reviewModal?.item.title} — {formatVND(reviewModal?.item.amount)}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitReview} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Ý kiến / Ghi chú của Giám đốc</Label>
              <Textarea
                rows={3}
                placeholder="Nhập ghi chú phê duyệt hoặc lý do từ chối..."
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setReviewModal(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={reviewMutation.isPending}
                variant={
                  reviewModal?.decision === 'APPROVED' ? 'default' : 'destructive'
                }
                className={
                  reviewModal?.decision === 'APPROVED'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : ''
                }
              >
                {reviewMutation.isPending
                  ? 'Đang xử lý...'
                  : reviewModal?.decision === 'APPROVED'
                    ? 'Xác nhận Duyệt'
                    : 'Xác nhận Từ chối'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
