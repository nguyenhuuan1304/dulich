import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { Role, SafeUser, UserRow, UserStatus } from '../common/types';
import { toSafeUser } from '../common/user.utils';
import { DatabaseService } from '../database/database.service';
import {
  CreateUserDto,
  ResetUserPasswordDto,
  UpdateUserDto,
  UpdateUserStatusDto,
} from './dto/users.dto';

@Injectable()
export class UsersService {
  constructor(private readonly db: DatabaseService) {}

  listUsers(query?: {
    search?: string;
    role?: string;
    status?: string;
  }): {
    users: SafeUser[];
    stats: {
      total: number;
      active: number;
      pendingFirstChange: number;
      locked: number;
    };
  } {
    const allRows = this.db.all<UserRow>(
      `SELECT * FROM users
       ORDER BY is_root DESC, created_at ASC, id ASC`,
    );

    const stats = {
      total: allRows.length,
      active: allRows.filter(
        (u) => u.status === UserStatus.ACTIVE && u.must_change_password === 0,
      ).length,
      pendingFirstChange: allRows.filter(
        (u) => u.status === UserStatus.ACTIVE && u.must_change_password === 1,
      ).length,
      locked: allRows.filter((u) => u.status === UserStatus.LOCKED).length,
    };

    const searchTerm = query?.search?.trim().toLowerCase() ?? '';
    const roleFilter = query?.role?.trim() ?? '';
    const statusFilter = query?.status?.trim() ?? '';

    const filtered = allRows.filter((u) => {
      if (searchTerm) {
        const match =
          u.full_name.toLowerCase().includes(searchTerm) ||
          u.username.toLowerCase().includes(searchTerm) ||
          (u.phone ?? '').toLowerCase().includes(searchTerm);
        if (!match) return false;
      }

      if (roleFilter && roleFilter !== 'ALL' && u.role !== roleFilter) {
        return false;
      }

      if (statusFilter && statusFilter !== 'ALL') {
        if (
          statusFilter === 'ACTIVE' &&
          !(u.status === UserStatus.ACTIVE && u.must_change_password === 0)
        ) {
          return false;
        }
        if (
          statusFilter === 'PENDING_PASSWORD' &&
          !(u.status === UserStatus.ACTIVE && u.must_change_password === 1)
        ) {
          return false;
        }
        if (statusFilter === 'LOCKED' && u.status !== UserStatus.LOCKED) {
          return false;
        }
      }

      return true;
    });

    return {
      users: filtered.map(toSafeUser),
      stats,
    };
  }

  listSalesStaff(): Array<{
    id: number;
    username: string;
    fullName: string;
    phone: string | null;
  }> {
    return this.db
      .all<UserRow>(
        `SELECT * FROM users WHERE role = ? AND status = 'ACTIVE' ORDER BY full_name ASC`,
        Role.SALE,
      )
      .map((u) => ({
        id: u.id,
        username: u.username,
        fullName: u.full_name,
        phone: u.phone,
      }));
  }

  listDirectory(): Array<{
    id: number;
    username: string;
    fullName: string;
    role: Role;
  }> {
    return this.db
      .all<UserRow>(
        `SELECT * FROM users WHERE status = 'ACTIVE' ORDER BY role ASC, full_name ASC`,
      )
      .map((u) => ({
        id: u.id,
        username: u.username,
        fullName: u.full_name,
        role: u.role,
      }));
  }

  async createUser(
    actorId: number,
    dto: CreateUserDto,
  ): Promise<{ user: SafeUser; defaultPassword: string }> {
    const username = dto.username.trim().toLowerCase();
    const existing = this.db.get<{ id: number }>(
      'SELECT id FROM users WHERE LOWER(username) = ?',
      username,
    );
    if (existing) {
      throw new ConflictException(`Tên đăng nhập "${username}" đã tồn tại.`);
    }

    const defaultPassword = dto.defaultPassword?.trim() || 'User@1234';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);
    const now = new Date().toISOString();
    const email =
      dto.email?.trim() || `${username}@myquynhontourist.vn`;

    const result = this.db.run(
      `INSERT INTO users (
        username, password_hash, full_name, phone, email, role,
        is_root, must_change_password, status, last_login_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, 1, 'ACTIVE', NULL, ?, ?)`,
      username,
      passwordHash,
      dto.fullName.trim(),
      dto.phone?.trim() || null,
      email,
      dto.role,
      now,
      now,
    );

    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'CREATE_USER', ?, ?, ?)`,
      actorId,
      username,
      `Tạo tài khoản nhân sự vai trò ${dto.role} (${dto.fullName.trim()})`,
      now,
    );

    const created = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      result.lastInsertRowid,
    )!;

    return {
      user: toSafeUser(created),
      defaultPassword,
    };
  }

  updateUser(
    actorId: number,
    targetId: number,
    dto: UpdateUserDto,
  ): SafeUser {
    const target = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      targetId,
    );
    if (!target) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân sự.');
    }

    if (target.is_root === 1 && dto.role && dto.role !== target.role) {
      throw new ForbiddenException(
        'Không thể thay đổi vai trò của tài khoản Root Giám đốc.',
      );
    }

    const now = new Date().toISOString();
    this.db.run(
      `UPDATE users
       SET full_name = ?, phone = ?, email = ?, role = ?, updated_at = ?
       WHERE id = ?`,
      dto.fullName?.trim() ?? target.full_name,
      dto.phone !== undefined ? dto.phone.trim() || null : target.phone,
      dto.email !== undefined ? dto.email.trim() || null : target.email,
      target.is_root === 1 ? target.role : (dto.role ?? target.role),
      now,
      targetId,
    );

    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'UPDATE_USER', ?, ?, ?)`,
      actorId,
      target.username,
      `Cập nhật thông tin / vai trò nhân sự`,
      now,
    );

    const updated = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      targetId,
    )!;
    return toSafeUser(updated);
  }

  updateUserStatus(
    actorId: number,
    targetId: number,
    dto: UpdateUserStatusDto,
  ): SafeUser {
    const target = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      targetId,
    );
    if (!target) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân sự.');
    }

    if (target.is_root === 1) {
      throw new ForbiddenException(
        'Không thể khóa tài khoản Root Giám đốc.',
      );
    }

    if (target.id === actorId) {
      throw new BadRequestException(
        'Không thể tự khóa tài khoản đang đăng nhập.',
      );
    }

    const now = new Date().toISOString();
    this.db.run(
      'UPDATE users SET status = ?, updated_at = ? WHERE id = ?',
      dto.status,
      now,
      targetId,
    );

    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'UPDATE_USER_STATUS', ?, ?, ?)`,
      actorId,
      target.username,
      dto.status === UserStatus.LOCKED
        ? 'Khóa quyền truy cập tài khoản'
        : 'Mở khóa quyền truy cập tài khoản',
      now,
    );

    const updated = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      targetId,
    )!;
    return toSafeUser(updated);
  }

  async resetPassword(
    actorId: number,
    targetId: number,
    dto: ResetUserPasswordDto,
  ): Promise<{ user: SafeUser; defaultPassword: string }> {
    const target = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      targetId,
    );
    if (!target) {
      throw new NotFoundException('Không tìm thấy tài khoản nhân sự.');
    }

    if (target.is_root === 1) {
      throw new ForbiddenException(
        'Tài khoản Root vui lòng dùng chức năng Đổi mật khẩu cá nhân.',
      );
    }

    const defaultPassword = dto.defaultPassword?.trim() || 'User@1234';
    const passwordHash = await bcrypt.hash(defaultPassword, 10);
    const now = new Date().toISOString();

    this.db.run(
      `UPDATE users
       SET password_hash = ?, must_change_password = 1, updated_at = ?
       WHERE id = ?`,
      passwordHash,
      now,
      targetId,
    );

    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'RESET_USER_PASSWORD', ?, 'Cấp lại mật khẩu mặc định và yêu cầu đổi mật khẩu lần đầu', ?)`,
      actorId,
      target.username,
      now,
    );

    const updated = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      targetId,
    )!;

    return {
      user: toSafeUser(updated),
      defaultPassword,
    };
  }
}
