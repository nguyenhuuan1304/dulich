import { SafeUser, UserRow } from '../common/types';

export function toSafeUser(row: UserRow): SafeUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    role: row.role,
    isRoot: row.is_root === 1,
    mustChangePassword: row.must_change_password === 1,
    status: row.status,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function validateStrongPassword(password: string): string | null {
  if (password.length < 8) {
    return 'Mật khẩu mới phải có tối thiểu 8 ký tự.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Mật khẩu mới phải gồm ít nhất 1 chữ hoa (A-Z).';
  }
  if (!/[a-z]/.test(password)) {
    return 'Mật khẩu mới phải gồm ít nhất 1 chữ thường (a-z).';
  }
  if (!/[0-9]/.test(password)) {
    return 'Mật khẩu mới phải gồm ít nhất 1 chữ số (0-9).';
  }
  return null;
}
