const vndFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

export function formatVND(amount: number | string | null | undefined): string {
  const numeric = Number(amount ?? 0);
  if (!Number.isFinite(numeric)) {
    return '0 VNĐ';
  }
  return `${vndFormatter.format(Math.round(numeric))} VNĐ`;
}
