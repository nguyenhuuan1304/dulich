import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from '../database/database.service';
import {
  AuthenticatedRequestUser,
  UserRow,
  UserStatus,
} from '../common/types';
import { ALLOW_BEFORE_PASSWORD_CHANGE_KEY } from './decorators';

interface JwtPayload {
  sub: number;
  username: string;
  role: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly db: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      user?: AuthenticatedRequestUser;
    }>();

    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Vui lòng đăng nhập để tiếp tục.');
    }

    const token = authHeader.slice(7).trim();
    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException(
        'Phiên đăng nhập đã hết hạn hoặc không hợp lệ.',
      );
    }

    const userRow = this.db.get<UserRow>(
      'SELECT * FROM users WHERE id = ?',
      payload.sub,
    );

    if (!userRow) {
      throw new UnauthorizedException('Tài khoản không tồn tại.');
    }

    if (userRow.status === UserStatus.LOCKED) {
      throw new ForbiddenException({
        code: 'ACCOUNT_LOCKED',
        message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ Giám đốc.',
      });
    }

    const allowBeforePwChange = this.reflector.getAllAndOverride<boolean>(
      ALLOW_BEFORE_PASSWORD_CHANGE_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (userRow.must_change_password === 1 && !allowBeforePwChange) {
      throw new ForbiddenException({
        code: 'MUST_CHANGE_PASSWORD',
        message:
          'Bạn bắt buộc phải đổi mật khẩu lần đầu trước khi truy cập hệ thống.',
      });
    }

    request.user = {
      id: userRow.id,
      username: userRow.username,
      fullName: userRow.full_name,
      role: userRow.role,
      isRoot: userRow.is_root === 1,
      mustChangePassword: userRow.must_change_password === 1,
      status: userRow.status,
    };

    return true;
  }
}
