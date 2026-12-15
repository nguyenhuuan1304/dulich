import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequestUser, Role } from '../common/types';
import {
  CreateUserDto,
  ResetUserPasswordDto,
  UpdateUserDto,
  UpdateUserStatusDto,
} from './dto/users.dto';
import { UsersService } from './users.service';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('sales')
  @Roles(Role.ADMIN, Role.QUAN_LY)
  listSales() {
    return this.usersService.listSalesStaff();
  }

  @Get('directory')
  @Roles(
    Role.ADMIN,
    Role.QUAN_LY,
    Role.SALE,
    Role.DIEU_HANH,
    Role.KE_TOAN,
  )
  listDirectory() {
    return this.usersService.listDirectory();
  }

  @Get()
  @Roles(Role.ADMIN)
  listUsers(
    @Query('search') search?: string,
    @Query('role') role?: string,
    @Query('status') status?: string,
  ) {
    return this.usersService.listUsers({ search, role, status });
  }

  @Post()
  @Roles(Role.ADMIN)
  createUser(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body() dto: CreateUserDto,
  ) {
    return this.usersService.createUser(user.id, dto);
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  updateUser(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserDto,
  ) {
    return this.usersService.updateUser(user.id, id, dto);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  updateStatus(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateUserStatusDto,
  ) {
    return this.usersService.updateUserStatus(user.id, id, dto);
  }

  @Post(':id/reset-password')
  @Roles(Role.ADMIN)
  resetPassword(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ResetUserPasswordDto,
  ) {
    return this.usersService.resetPassword(user.id, id, dto);
  }
}
