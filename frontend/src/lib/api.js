const TOKEN_KEY = 'mqn_erp_token';
const USER_KEY = 'mqn_erp_user';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY);
}

export function setStoredSession(token, user, remember = true) {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);

  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(TOKEN_KEY, token);
  storage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  const raw = localStorage.getItem(USER_KEY) || sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export class ApiError extends Error {
  constructor(message, status, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`/api${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    const message = Array.isArray(data?.message)
      ? data.message[0]
      : data?.message || 'Đã xảy ra lỗi hệ thống.';
    throw new ApiError(message, res.status, data?.code);
  }

  return data;
}

export const ROLE_META = {
  ADMIN: {
    label: 'Giám đốc',
    shortBadge: 'ADMIN / GIÁM ĐỐC',
    pillClass: 'bg-purple-50 text-purple-700 border border-purple-200',
    avatarClass: 'bg-indigo-100 text-indigo-700',
  },
  SALE: {
    label: 'Sale',
    shortBadge: 'PHÒNG KINH DOANH / SALE',
    pillClass: 'bg-sky-50 text-sky-700 border border-sky-200',
    avatarClass: 'bg-sky-100 text-sky-700',
  },
  DIEU_HANH: {
    label: 'Điều hành',
    shortBadge: 'PHÒNG ĐIỀU HÀNH TOUR',
    pillClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    avatarClass: 'bg-amber-100 text-amber-700',
  },
  KE_TOAN: {
    label: 'Kế toán',
    shortBadge: 'PHÒNG KẾ TOÁN / TÀI CHÍNH',
    pillClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    avatarClass: 'bg-emerald-100 text-emerald-700',
  },
  QUAN_LY: {
    label: 'Quản lý chung',
    shortBadge: 'QUẢN LÝ CHUNG',
    pillClass: 'bg-slate-100 text-slate-700 border border-slate-200',
    avatarClass: 'bg-slate-200 text-slate-700',
  },
};

export const STAGE_META = {
  CHOT_KHACH: {
    label: 'Chốt khách',
    step: 1,
    ownerRole: 'SALE',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    headerAccent: 'border-t-sky-500',
  },
  DIEU_TOUR: {
    label: 'Điều tour',
    step: 2,
    ownerRole: 'DIEU_HANH',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    headerAccent: 'border-t-amber-500',
  },
  THU_CHI: {
    label: 'Thu / Chi',
    step: 3,
    ownerRole: 'KE_TOAN',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    headerAccent: 'border-t-emerald-500',
  },
  XUAT_HOA_DON: {
    label: 'Xuất hóa đơn',
    step: 4,
    ownerRole: 'KE_TOAN',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    headerAccent: 'border-t-violet-500',
  },
  HOAN_THANH: {
    label: 'Hoàn thành',
    step: 5,
    ownerRole: 'ALL',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    headerAccent: 'border-t-teal-600',
  },
};

export function formatVND(amount) {
  return `${Number(amount || 0).toLocaleString('vi-VN')} đ`;
}

export function formatMillions(amount) {
  const num = Number(amount || 0);
  if (Math.abs(num) >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(2)} tỷ`;
  }
  if (Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1)} tr`;
  }
  return formatVND(num);
}

export function getInitials(fullName = '') {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatLastLogin(iso) {
  if (!iso) return 'Chưa đăng nhập';
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Vừa xong';
  if (diffMins < 60) return `${diffMins} phút trước`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;
  return date.toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}
