import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';
import { Role, STAFF_ROLES, UserStatus } from '../../common/types';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập tên đăng nhập.' })
  @Matches(/^[a-zA-Z0-9._-]{3,40}$/, {
    message:
      'Tên đăng nhập chỉ gồm chữ, số, dấu chấm, gạch dưới hoặc gạch ngang (3-40 ký tự).',
  })
  username!: string;

  @IsString()
  @IsNotEmpty({ message: 'Vui lòng nhập họ và tên nhân viên.' })
  fullName!: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsIn(STAFF_ROLES, {
    message:
      'Vai trò phải thuộc 1 trong 4 nhóm: SALE, DIEU_HANH, KE_TOAN, QUAN_LY.',
  })
  role!: Role;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Mật khẩu mặc định tối thiểu 6 ký tự.' })
  defaultPassword?: string;
}

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Họ và tên không được để trống.' })
  fullName?: string;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  email?: string;

  @IsOptional()
  @IsIn(STAFF_ROLES, {
    message:
      'Vai trò nhân viên phải thuộc: SALE, DIEU_HANH, KE_TOAN, QUAN_LY.',
  })
  role?: Role;
}

export class UpdateUserStatusDto {
  @IsIn([UserStatus.ACTIVE, UserStatus.LOCKED], {
    message: 'Trạng thái không hợp lệ (ACTIVE hoặc LOCKED).',
  })
  status!: UserStatus;
}

export class ResetUserPasswordDto {
  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Mật khẩu mặc định tối thiểu 6 ký tự.' })
  defaultPassword?: string;
}
