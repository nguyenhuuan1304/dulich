import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthenticatedRequestUser } from '../common/types';
import { AuthService } from './auth.service';
import { AllowBeforePasswordChange, CurrentUser } from './decorators';
import {
  ChangePasswordDto,
  FirstChangePasswordDto,
  LoginDto,
} from './dto/auth.dto';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @UseGuards(JwtAuthGuard)
  @AllowBeforePasswordChange()
  @Get('me')
  me(@CurrentUser() user: AuthenticatedRequestUser) {
    return this.authService.getMe(user.id);
  }

  @UseGuards(JwtAuthGuard)
  @AllowBeforePasswordChange()
  @Post('first-change-password')
  firstChangePassword(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body() dto: FirstChangePasswordDto,
  ) {
    return this.authService.firstChangePassword(user.id, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post('change-password')
  changePassword(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(user.id, dto);
  }
}
