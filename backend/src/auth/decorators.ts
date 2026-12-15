import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import { AuthenticatedRequestUser, Role } from '../common/types';

export const ROLES_KEY = 'roles';
export const ALLOW_BEFORE_PASSWORD_CHANGE_KEY = 'allow_before_password_change';

export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const AllowBeforePasswordChange = () =>
  SetMetadata(ALLOW_BEFORE_PASSWORD_CHANGE_KEY, true);

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedRequestUser => {
    const request = ctx
      .switchToHttp()
      .getRequest<{ user: AuthenticatedRequestUser }>();
    return request.user;
  },
);
