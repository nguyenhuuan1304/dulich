import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, MapPin, Plus } from 'lucide-react';
import { useState } from 'react';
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
import { apiRequest } from '@/lib/api';
import { formatVND } from '@/lib/currency';
import { queryKeys } from '@/lib/queryClient';

export function AdminToursPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    tourType: 'GHEP',
    duration: '1 Ngày',
    pricePerPax: 850000,
    departureSchedule: 'Khởi hành hằng ngày (07:30)',
  });

  const { data: tours = [] } = useQuery({
    queryKey: queryKeys.tours,
    queryFn: () => apiRequest('/tours'),
  });

  const createMutation = useMutation({
    mutationFn: (payload) =>
      apiRequest('/tours', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: () => {
      setOpen(false);
      setForm({
        code: '',
        name: '',
        tourType: 'GHEP',
        duration: '1 Ngày',
        pricePerPax: 850000,
        departureSchedule: 'Khởi hành hằng ngày (07:30)',
      });
      qc.invalidateQueries({ queryKey: queryKeys.tours });
    },
  });

  const handleCreate = (e) => {
    e.preventDefault();
    createMutation.mutate({
      ...form,
      pricePerPax: Number(form.pricePerPax),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Quản lý Sản phẩm &amp; Lịch trình Tour
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Danh mục tour ghép hằng ngày và tour đoàn doanh nghiệp tại Quy Nhơn — Phú Yên.
          </p>
        </div>

        <Button type="button" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" />
          <span>Thêm sản phẩm Tour</span>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {tours.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              Chưa có sản phẩm Tour nào. Nhấn &ldquo;Thêm sản phẩm Tour&rdquo; để khởi tạo.
            </CardContent>
          </Card>
        ) : (
          tours.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {t.code}
                      </span>
                      <Badge variant={t.tour_type === 'DOAN' ? 'purple' : 'info'}>
                        {t.tour_type === 'DOAN' ? 'Tour Đoàn' : 'Tour Ghép'}
                      </Badge>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-foreground">
                      {t.name}
                    </h3>
                  </div>

                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Đơn giá / khách</p>
                    <p className="text-base font-bold text-emerald-700 tabular-nums">
                      {formatVND(t.price_per_pax)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {t.duration}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5" />
                    {t.departure_schedule}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Thêm sản phẩm Tour mới</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Mã Tour *</Label>
                <Input
                  type="text"
                  required
                  placeholder="MQN-HT-05"
                  className="font-mono"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Loại hình</Label>
                <Select
                  value={form.tourType}
                  onValueChange={(val) => setForm({ ...form, tourType: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GHEP">Tour Ghép</SelectItem>
                    <SelectItem value="DOAN">Tour Đoàn</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>Tên sản phẩm Tour *</Label>
              <Input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Thời lượng</Label>
                <Input
                  type="text"
                  required
                  value={form.duration}
                  onChange={(e) =>
                    setForm({ ...form, duration: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Giá / khách (VNĐ)</Label>
                <CurrencyInput
                  format
                  required
                  min={0}
                  value={form.pricePerPax}
                  onValueChange={(val) =>
                    setForm({ ...form, pricePerPax: val })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Lịch khởi hành</Label>
              <Input
                type="text"
                required
                value={form.departureSchedule}
                onChange={(e) =>
                  setForm({ ...form, departureSchedule: e.target.value })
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
                {createMutation.isPending ? 'Đang lưu...' : 'Lưu Tour'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
