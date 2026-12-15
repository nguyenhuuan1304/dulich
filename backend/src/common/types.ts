export enum Role {
  ADMIN = 'ADMIN',
  SALE = 'SALE',
  DIEU_HANH = 'DIEU_HANH',
  KE_TOAN = 'KE_TOAN',
  QUAN_LY = 'QUAN_LY',
}

export const STAFF_ROLES: Role[] = [
  Role.SALE,
  Role.DIEU_HANH,
  Role.KE_TOAN,
  Role.QUAN_LY,
];

export enum UserStatus {
  ACTIVE = 'ACTIVE',
  LOCKED = 'LOCKED',
}

export enum BookingStage {
  CHOT_KHACH = 'CHOT_KHACH',
  DIEU_TOUR = 'DIEU_TOUR',
  THU_CHI = 'THU_CHI',
  XUAT_HOA_DON = 'XUAT_HOA_DON',
  HOAN_THANH = 'HOAN_THANH',
}

export const STAGE_ORDER: BookingStage[] = [
  BookingStage.CHOT_KHACH,
  BookingStage.DIEU_TOUR,
  BookingStage.THU_CHI,
  BookingStage.XUAT_HOA_DON,
  BookingStage.HOAN_THANH,
];

export enum ApprovalType {
  PHIEU_CHI = 'PHIEU_CHI',
  HOP_DONG = 'HOP_DONG',
  TAM_UNG = 'TAM_UNG',
}

export enum ApprovalStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface UserRow {
  id: number;
  username: string;
  password_hash: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  role: Role;
  is_root: number;
  must_change_password: number;
  status: UserStatus;
  last_login_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SafeUser {
  id: number;
  username: string;
  fullName: string;
  phone: string | null;
  email: string | null;
  role: Role;
  isRoot: boolean;
  mustChangePassword: boolean;
  status: UserStatus;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthenticatedRequestUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
  isRoot: boolean;
  mustChangePassword: boolean;
  status: UserStatus;
}
