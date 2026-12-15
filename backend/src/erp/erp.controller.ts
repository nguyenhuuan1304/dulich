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
  AdvanceBookingDto,
  AssignLeadDto,
  CreateApprovalDto,
  CreateBookingDto,
  CreateLeadDto,
  CreateTourDto,
  RecordTransactionDto,
  ReviewApprovalDto,
  UpdateBookingDto,
  UpdateLeadStatusDto,
} from './dto/erp.dto';
import { ErpService } from './erp.service';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class ErpController {
  constructor(private readonly erpService: ErpService) {}

  // ---- Dashboard ----
  @Get('dashboard/executive')
  @Roles(Role.ADMIN, Role.QUAN_LY)
  getExecutiveDashboard() {
    return this.erpService.getExecutiveDashboard();
  }

  // ---- Tours ----
  @Get('tours')
  @Roles(
    Role.ADMIN,
    Role.QUAN_LY,
    Role.SALE,
    Role.DIEU_HANH,
    Role.KE_TOAN,
  )
  listTours() {
    return this.erpService.listTours();
  }

  @Post('tours')
  @Roles(Role.ADMIN, Role.QUAN_LY, Role.DIEU_HANH)
  createTour(@Body() dto: CreateTourDto) {
    return this.erpService.createTour(dto);
  }

  // ---- Leads ----
  @Get('leads')
  @Roles(Role.ADMIN, Role.QUAN_LY, Role.SALE)
  listLeads(@CurrentUser() user: AuthenticatedRequestUser) {
    return this.erpService.listLeads(user);
  }

  @Post('leads')
  @Roles(Role.ADMIN, Role.QUAN_LY, Role.SALE)
  createLead(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body() dto: CreateLeadDto,
  ) {
    return this.erpService.createLead(user, dto);
  }

  @Patch('leads/:id/assign')
  @Roles(Role.ADMIN, Role.QUAN_LY)
  assignLead(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AssignLeadDto,
  ) {
    return this.erpService.assignLead(user, id, dto);
  }

  @Patch('leads/:id/status')
  @Roles(Role.ADMIN, Role.QUAN_LY, Role.SALE)
  updateLeadStatus(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateLeadStatusDto,
  ) {
    return this.erpService.updateLeadStatus(user, id, dto);
  }

  @Post('leads/:id/convert')
  @Roles(Role.ADMIN, Role.QUAN_LY, Role.SALE)
  convertLead(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.erpService.convertLeadToBooking(user, id);
  }

  // ---- Bookings / Kanban Workspace ----
  @Get('bookings')
  @Roles(
    Role.ADMIN,
    Role.QUAN_LY,
    Role.SALE,
    Role.DIEU_HANH,
    Role.KE_TOAN,
  )
  listBookings(@CurrentUser() user: AuthenticatedRequestUser) {
    return this.erpService.listBookings(user);
  }

  @Post('bookings')
  @Roles(Role.ADMIN, Role.QUAN_LY, Role.SALE)
  createBooking(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body() dto: CreateBookingDto,
  ) {
    return this.erpService.createBooking(user, dto);
  }

  @Patch('bookings/:id')
  @Roles(
    Role.ADMIN,
    Role.QUAN_LY,
    Role.SALE,
    Role.DIEU_HANH,
    Role.KE_TOAN,
  )
  updateBooking(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBookingDto,
  ) {
    return this.erpService.updateBooking(user, id, dto);
  }

  @Post('bookings/:id/advance')
  @Roles(
    Role.ADMIN,
    Role.QUAN_LY,
    Role.SALE,
    Role.DIEU_HANH,
    Role.KE_TOAN,
  )
  advanceBooking(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AdvanceBookingDto,
  ) {
    return this.erpService.advanceBookingStage(user, id, dto);
  }

  // ---- Approvals ----
  @Get('approvals')
  @Roles(
    Role.ADMIN,
    Role.QUAN_LY,
    Role.SALE,
    Role.DIEU_HANH,
    Role.KE_TOAN,
  )
  listApprovals(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Query('status') status?: string,
  ) {
    return this.erpService.listApprovals(user, status);
  }

  @Post('approvals')
  @Roles(
    Role.ADMIN,
    Role.QUAN_LY,
    Role.SALE,
    Role.DIEU_HANH,
    Role.KE_TOAN,
  )
  createApproval(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body() dto: CreateApprovalDto,
  ) {
    return this.erpService.createApproval(user, dto);
  }

  @Patch('approvals/:id/review')
  @Roles(Role.ADMIN)
  reviewApproval(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReviewApprovalDto,
  ) {
    return this.erpService.reviewApproval(user, id, dto);
  }

  // ---- Finance & Audit ----
  @Get('finance/transactions')
  @Roles(Role.ADMIN, Role.QUAN_LY, Role.KE_TOAN)
  listTransactions() {
    return this.erpService.listTransactions();
  }

  @Post('finance/transactions')
  @Roles(Role.ADMIN, Role.KE_TOAN)
  recordTransaction(
    @CurrentUser() user: AuthenticatedRequestUser,
    @Body() dto: RecordTransactionDto,
  ) {
    return this.erpService.recordTransaction(user, dto);
  }

  @Get('audit-logs')
  @Roles(Role.ADMIN)
  listAuditLogs() {
    return this.erpService.listAuditLogs();
  }
}
