import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { SafeUser, UserRow, UserStatus } from '../common/types';
import { toSafeUser, validateStrongPassword } from '../common/user.utils';
import { DatabaseService } from '../database/database.service';
import {
  ChangePasswordDto,
  FirstChangePasswordDto,
  LoginDto,
} from './dto/auth.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<{
    accessToken: string;
    user: SafeUser;
  }> {
    const username = dto.username.trim().toLowerCase();
    const userRow = this.db.get<UserRow>(
      'SELECT * FROM users WHERE LOWER(username) = ?',
      username,
    );

    if (!userRow) {
      throw new UnauthorizedException(
        'Tên đăng nhập hoặc mật khẩu không chính xác.',
      );
    }

    if (userRow.status === UserStatus.LOCKED) {
      throw new ForbiddenException(
        'Tài khoản này đã bị khóa truy cập. Vui lòng liên hệ Giám đốc.',
      );
    }

    const valid = await bcrypt.compare(dto.password, userRow.password_hash);
    if (!valid) {
      throw new UnauthorizedException(
        'Tên đăng nhập hoặc mật khẩu không chính xác.',
      );
    }

    const now = new Date().toISOString();
    this.db.run(
      'UPDATE users SET last_login_at = ?, updated_at = ? WHERE id = ?',
      now,
      now,
      userRow.id,
    );
    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'AUTH_LOGIN', ?, 'Đăng nhập hệ thống thành công', ?)`,
      userRow.id,
      userRow.username,
      now,
    );

    const updatedUser = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      userRow.id,
    )!;

    const accessToken = await this.signToken(updatedUser);
    return {
      accessToken,
      user: toSafeUser(updatedUser),
    };
  }

  getMe(userId: number): SafeUser {
    const userRow = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      userId,
    );
    if (!userRow) {
      throw new UnauthorizedException('Tài khoản không tồn tại.');
    }
    return toSafeUser(userRow);
  }

  async firstChangePassword(
    userId: number,
    dto: FirstChangePasswordDto,
  ): Promise<{ accessToken: string; user: SafeUser }> {
    const userRow = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      userId,
    );
    if (!userRow) {
      throw new UnauthorizedException('Tài khoản không tồn tại.');
    }
    if (userRow.must_change_password !== 1) {
      throw new BadRequestException(
        'Tài khoản này đã hoàn tất đổi mật khẩu lần đầu.',
      );
    }

    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Xác nhận mật khẩu mới không khớp.');
    }

    const strengthError = validateStrongPassword(dto.newPassword);
    if (strengthError) {
      throw new BadRequestException(strengthError);
    }

    const isSameAsDefault = await bcrypt.compare(
      dto.newPassword,
      userRow.password_hash,
    );
    if (isSameAsDefault) {
      throw new BadRequestException(
        'Mật khẩu mới không được trùng với mật khẩu mặc định ban đầu.',
      );
    }

    const newHash = await bcrypt.hash(dto.newPassword, 10);
    const now = new Date().toISOString();

    this.db.run(
      `UPDATE users
       SET password_hash = ?, must_change_password = 0, updated_at = ?
       WHERE id = ?`,
      newHash,
      now,
      userId,
    );
    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'FIRST_CHANGE_PASSWORD', ?, 'Hoàn tất đổi mật khẩu lần đầu', ?)`,
      userId,
      userRow.username,
      now,
    );

    const updated = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      userId,
    )!;
    const accessToken = await this.signToken(updated);

    return {
      accessToken,
      user: toSafeUser(updated),
    };
  }

  async changePassword(
    userId: number,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const userRow = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      userId,
    );
    if (!userRow) {
      throw new UnauthorizedException('Tài khoản không tồn tại.');
    }

    const valid = await bcrypt.compare(
      dto.currentPassword,
      userRow.password_hash,
    );
    if (!valid) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác.');
    }

    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('Xác nhận mật khẩu mới không khớp.');
    }

    const strengthError = validateStrongPassword(dto.newPassword);
    if (strengthError) {
      throw new BadRequestException(strengthError);
    }

    const isSame = await bcrypt.compare(dto.newPassword, userRow.password_hash);
    if (isSame) {
      throw new BadRequestException(
        'Mật khẩu mới phải khác mật khẩu hiện tại.',
      );
    }

    const newHash = await bcrypt.hash(dto.newPassword, 10);
    const now = new Date().toISOString();
    this.db.run(
      `UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?`,
      newHash,
      now,
      userId,
    );
    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'CHANGE_PASSWORD', ?, 'Tự cập nhật mật khẩu tài khoản', ?)`,
      userId,
      userRow.username,
      now,
    );

    return { message: 'Đổi mật khẩu thành công.' };
  }

  private async signToken(user: UserRow): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      username: user.username,
      role: user.role,
    });
  }
}
