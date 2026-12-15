const vndNumberFormatter = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 0,
});

/**
 * Format a numeric amount into Vietnamese Dong (VNĐ) currency string.
 * Safely handles null, undefined, empty strings, and NaN.
 */
export function formatVND(amount, { suffix = 'VNĐ' } = {}) {
  if (amount === null || amount === undefined || amount === '') {
    return `0 ${suffix}`;
  }
  const numeric = typeof amount === 'number' ? amount : Number(amount);
  if (!Number.isFinite(numeric)) {
    return `0 ${suffix}`;
  }
  return `${vndNumberFormatter.format(Math.round(numeric))} ${suffix}`;
}

/**
 * Format large VND amounts into compact Vietnamese units (tr / tỷ VNĐ)
 * for executive KPI cards and chart tooltips.
 */
export function formatCompactVND(amount, { suffix = 'VNĐ' } = {}) {
  const numeric = Number(amount || 0);
  if (!Number.isFinite(numeric)) {
    return `0 ${suffix}`;
  }
  if (Math.abs(numeric) >= 1_000_000_000) {
    return `${(numeric / 1_000_000_000).toFixed(2).replace('.', ',')} tỷ ${suffix}`;
  }
  if (Math.abs(numeric) >= 1_000_000) {
    return `${(numeric / 1_000_000).toFixed(1).replace('.', ',')} tr ${suffix}`;
  }
  return formatVND(numeric, { suffix });
}

/**
 * Format a numeric value for controlled form inputs.
 * - format = false (default): returns plain numeric string (e.g. 50000 -> "50000")
 * - format = true: formats with dot separators (e.g. 50000 -> "50.000")
 */
export function formatCurrencyInput(value, format = false) {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  const digits = String(value).replace(/\D/g, '');
  if (!digits) return '';
  if (!format) return digits;
  return vndNumberFormatter.format(Number(digits));
}

/**
 * Extract raw numeric string from an input value (e.g. "50.000" -> "50000").
 */
export function parseCurrencyInput(value) {
  if (value === null || value === undefined || value === '') {
    return '';
  }
  return String(value).replace(/\D/g, '');
}

/**
 * Parse a formatted VND string back into an integer number.
 */
export function parseVND(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? Math.round(value) : 0;
  }
  const digits = String(value || '').replace(/[^\d-]/g, '');
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : 0;
}
