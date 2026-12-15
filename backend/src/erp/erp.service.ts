import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { formatVND } from '../common/currency.utils';
import {
  ApprovalStatus,
  ApprovalType,
  AuthenticatedRequestUser,
  BookingStage,
  Role,
  STAGE_ORDER,
} from '../common/types';
import { DatabaseService } from '../database/database.service';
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

@Injectable()
export class ErpService {
  constructor(private readonly db: DatabaseService) {}

  // ==================== DASHBOARD ====================
  getExecutiveDashboard() {
    const monthlyRaw = this.db.all<{
      month: string;
      revenue: number;
      expense: number;
    }>(`
      SELECT
        substr(tx_date, 1, 7) AS month,
        SUM(CASE WHEN tx_type = 'THU' THEN amount ELSE 0 END) AS revenue,
        SUM(CASE WHEN tx_type = 'CHI' THEN amount ELSE 0 END) AS expense
      FROM financial_transactions
      GROUP BY substr(tx_date, 1, 7)
      ORDER BY month ASC
      LIMIT 12
    `);

    const monthlySeries = monthlyRaw.map((row) => ({
      month: row.month,
      label: `T${Number(row.month.slice(5, 7))}/${row.month.slice(2, 4)}`,
      revenue: Number(row.revenue || 0),
      expense: Number(row.expense || 0),
      profit: Number(row.revenue || 0) - Number(row.expense || 0),
    }));

    const totals = this.db.get<{
      totalRevenue: number;
      totalExpense: number;
    }>(`
      SELECT
        COALESCE(SUM(CASE WHEN tx_type = 'THU' THEN amount ELSE 0 END), 0) AS totalRevenue,
        COALESCE(SUM(CASE WHEN tx_type = 'CHI' THEN amount ELSE 0 END), 0) AS totalExpense
      FROM financial_transactions
    `);

    const totalRevenue = Number(totals?.totalRevenue || 0);
    const totalExpense = Number(totals?.totalExpense || 0);
    const netProfit = totalRevenue - totalExpense;

    const approvalCounts = this.db.get<{
      totalPending: number;
      phieuChiPending: number;
      hopDongPending: number;
      tamUngPending: number;
      pendingAmount: number;
    }>(`
      SELECT
        COUNT(*) AS totalPending,
        SUM(CASE WHEN type = 'PHIEU_CHI' THEN 1 ELSE 0 END) AS phieuChiPending,
        SUM(CASE WHEN type = 'HOP_DONG' THEN 1 ELSE 0 END) AS hopDongPending,
        SUM(CASE WHEN type = 'TAM_UNG' THEN 1 ELSE 0 END) AS tamUngPending,
        COALESCE(SUM(amount), 0) AS pendingAmount
      FROM approvals
      WHERE status = 'PENDING'
    `);

    const pendingApprovals = this.db.all(`
      SELECT
        a.*,
        u.full_name AS requester_name,
        u.role AS requester_role,
        b.booking_code AS booking_code,
        b.customer_name AS booking_customer
      FROM approvals a
      LEFT JOIN users u ON u.id = a.requested_by
      LEFT JOIN bookings_tasks b ON b.id = a.booking_id
      WHERE a.status = 'PENDING'
      ORDER BY a.created_at DESC
      LIMIT 6
    `);

    const leadStats = this.db.get<{
      total: number;
      unassigned: number;
      inProgress: number;
      converted: number;
    }>(`
      SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN assigned_sale_id IS NULL THEN 1 ELSE 0 END) AS unassigned,
        SUM(CASE WHEN assigned_sale_id IS NOT NULL AND status IN ('ASSIGNED', 'CONTACTED') THEN 1 ELSE 0 END) AS inProgress,
        SUM(CASE WHEN status = 'CONVERTED' THEN 1 ELSE 0 END) AS converted
      FROM leads
    `);

    const stageCounts = this.db.all<{ stage: string; count: number }>(`
      SELECT stage, COUNT(*) AS count FROM bookings_tasks GROUP BY stage
    `);

    const salePerformance = this.db.all(`
      SELECT
        u.id,
        u.full_name AS fullName,
        u.username,
        COUNT(DISTINCT b.id) AS bookingCount,
        COALESCE(SUM(b.total_amount), 0) AS totalSalesValue,
        COUNT(DISTINCT l.id) AS assignedLeadCount
      FROM users u
      LEFT JOIN bookings_tasks b ON b.sale_id = u.id
      LEFT JOIN leads l ON l.assigned_sale_id = u.id
      WHERE u.role = 'SALE' AND u.status = 'ACTIVE'
      GROUP BY u.id
      ORDER BY totalSalesValue DESC
    `);

    return {
      kpis: {
        totalRevenue,
        totalExpense,
        netProfit,
        profitMargin:
          totalRevenue > 0 ? Math.round((netProfit / totalRevenue) * 1000) / 10 : 0,
      },
      monthlySeries,
      approvalCounts: {
        totalPending: Number(approvalCounts?.totalPending || 0),
        phieuChiPending: Number(approvalCounts?.phieuChiPending || 0),
        hopDongPending: Number(approvalCounts?.hopDongPending || 0),
        tamUngPending: Number(approvalCounts?.tamUngPending || 0),
        pendingAmount: Number(approvalCounts?.pendingAmount || 0),
      },
      pendingApprovals,
      leadStats: {
        total: Number(leadStats?.total || 0),
        unassigned: Number(leadStats?.unassigned || 0),
        inProgress: Number(leadStats?.inProgress || 0),
        converted: Number(leadStats?.converted || 0),
      },
      stageCounts,
      salePerformance,
    };
  }

  // ==================== TOURS ====================
  listTours() {
    return this.db.all('SELECT * FROM tours ORDER BY id DESC');
  }

  createTour(dto: CreateTourDto) {
    const existing = this.db.get<{ id: number }>(
      'SELECT id FROM tours WHERE LOWER(code) = ?',
      dto.code.trim().toLowerCase(),
    );
    if (existing) {
      throw new BadRequestException(`Mã tour "${dto.code}" đã tồn tại.`);
    }

    const now = new Date().toISOString();
    const res = this.db.run(
      `INSERT INTO tours (code, name, tour_type, duration, price_per_pax, departure_schedule, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`,
      dto.code.trim().toUpperCase(),
      dto.name.trim(),
      dto.tourType,
      dto.duration.trim(),
      dto.pricePerPax,
      dto.departureSchedule.trim(),
      now,
    );
    return this.db.get('SELECT * FROM tours WHERE id = ?', res.lastInsertRowid);
  }

  // ==================== LEADS ====================
  listLeads(user: AuthenticatedRequestUser) {
    const baseQuery = `
      SELECT
        l.*,
        t.name AS tour_name,
        t.code AS tour_code,
        u.full_name AS assigned_sale_name,
        u.username AS assigned_sale_username
      FROM leads l
      LEFT JOIN tours t ON t.id = l.interested_tour_id
      LEFT JOIN users u ON u.id = l.assigned_sale_id
    `;

    if (user.role === Role.SALE) {
      return this.db.all(
        `${baseQuery} WHERE l.assigned_sale_id = ? ORDER BY l.updated_at DESC`,
        user.id,
      );
    }

    return this.db.all(`${baseQuery} ORDER BY l.assigned_sale_id IS NOT NULL ASC, l.created_at DESC`);
  }

  createLead(user: AuthenticatedRequestUser, dto: CreateLeadDto) {
    const now = new Date().toISOString();
    const assignedSaleId =
      user.role === Role.SALE ? user.id : (dto.assignedSaleId ?? null);
    const status = assignedSaleId ? 'ASSIGNED' : 'NEW';

    const res = this.db.run(
      `INSERT INTO leads (
        customer_name, phone, source, interested_tour_id, pax_count,
        expected_date, estimated_value, assigned_sale_id, status, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      dto.customerName.trim(),
      dto.phone.trim(),
      dto.source.trim(),
      dto.interestedTourId ?? null,
      dto.paxCount,
      dto.expectedDate ?? null,
      dto.estimatedValue,
      assignedSaleId,
      status,
      dto.notes?.trim() || null,
      now,
      now,
    );

    return this.db.get(
      `SELECT l.*, t.name AS tour_name, u.full_name AS assigned_sale_name
       FROM leads l
       LEFT JOIN tours t ON t.id = l.interested_tour_id
       LEFT JOIN users u ON u.id = l.assigned_sale_id
       WHERE l.id = ?`,
      res.lastInsertRowid,
    );
  }

  assignLead(
    actor: AuthenticatedRequestUser,
    leadId: number,
    dto: AssignLeadDto,
  ) {
    const lead = this.db.get<{ id: number; status: string }>(
      'SELECT id, status FROM leads WHERE id = ?',
      leadId,
    );
    if (!lead) {
      throw new NotFoundException('Không tìm thấy Lead.');
    }

    if (dto.saleId) {
      const saleUser = this.db.get<{ id: number; role: string; status: string }>(
        'SELECT id, role, status FROM users WHERE id = ?',
        dto.saleId,
      );
      if (!saleUser || saleUser.role !== Role.SALE) {
        throw new BadRequestException('Nhân sự được chọn không phải vai trò Sale.');
      }
      if (saleUser.status !== 'ACTIVE') {
        throw new BadRequestException('Tài khoản Sale đang bị khóa.');
      }
    }

    const now = new Date().toISOString();
    const nextStatus =
      dto.saleId && lead.status === 'NEW'
        ? 'ASSIGNED'
        : !dto.saleId && lead.status === 'ASSIGNED'
          ? 'NEW'
          : lead.status;

    this.db.run(
      `UPDATE leads SET assigned_sale_id = ?, status = ?, updated_at = ? WHERE id = ?`,
      dto.saleId ?? null,
      nextStatus,
      now,
      leadId,
    );

    this.db.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'ASSIGN_LEAD', ?, ?, ?)`,
      actor.id,
      `LEAD-${leadId}`,
      dto.saleId
        ? `Phân bổ Lead #${leadId} cho Sale #${dto.saleId}`
        : `Hủy phân bổ Sale cho Lead #${leadId}`,
      now,
    );

    return this.db.get(
      `SELECT l.*, t.name AS tour_name, u.full_name AS assigned_sale_name
       FROM leads l
       LEFT JOIN tours t ON t.id = l.interested_tour_id
       LEFT JOIN users u ON u.id = l.assigned_sale_id
       WHERE l.id = ?`,
      leadId,
    );
  }

  updateLeadStatus(
    user: AuthenticatedRequestUser,
    leadId: number,
    dto: UpdateLeadStatusDto,
  ) {
    const lead = this.db.get<{
      id: number;
      assigned_sale_id: number | null;
      notes: string | null;
    }>('SELECT * FROM leads WHERE id = ?', leadId);
    if (!lead) {
      throw new NotFoundException('Không tìm thấy Lead.');
    }

    if (user.role === Role.SALE && lead.assigned_sale_id !== user.id) {
      throw new ForbiddenException('Bạn chỉ có thể cập nhật Lead được giao cho mình.');
    }

    const now = new Date().toISOString();
    this.db.run(
      `UPDATE leads SET status = ?, notes = COALESCE(?, notes), updated_at = ? WHERE id = ?`,
      dto.status,
      dto.notes !== undefined ? dto.notes.trim() || null : null,
      now,
      leadId,
    );

    return this.db.get(
      `SELECT l.*, t.name AS tour_name, u.full_name AS assigned_sale_name
       FROM leads l
       LEFT JOIN tours t ON t.id = l.interested_tour_id
       LEFT JOIN users u ON u.id = l.assigned_sale_id
       WHERE l.id = ?`,
      leadId,
    );
  }

  convertLeadToBooking(user: AuthenticatedRequestUser, leadId: number) {
    const lead = this.db.get<{
      id: number;
      customer_name: string;
      phone: string;
      interested_tour_id: number | null;
      pax_count: number;
      expected_date: string | null;
      estimated_value: number;
      assigned_sale_id: number | null;
      status: string;
      notes: string | null;
    }>('SELECT * FROM leads WHERE id = ?', leadId);

    if (!lead) {
      throw new NotFoundException('Không tìm thấy Lead.');
    }

    if (user.role === Role.SALE && lead.assigned_sale_id !== user.id) {
      throw new ForbiddenException('Bạn chỉ có thể chốt Lead được giao cho mình.');
    }

    if (lead.status === 'CONVERTED') {
      throw new BadRequestException('Lead này đã được chuyển thành Booking.');
    }

    const now = new Date().toISOString();
    const bookingCode = `BK-2026-${Math.floor(100 + Math.random() * 899)}`;
    const saleId = lead.assigned_sale_id ?? (user.role === Role.SALE ? user.id : null);

    return this.db.transaction(() => {
      const res = this.db.run(
        `INSERT INTO bookings_tasks (
          booking_code, lead_id, tour_id, customer_name, customer_phone, pax_count,
          departure_date, total_amount, deposit_amount, paid_amount, stage, contract_status,
          sale_id, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 'CHOT_KHACH', 'DRAFT', ?, ?, ?, ?)`,
        bookingCode,
        lead.id,
        lead.interested_tour_id,
        lead.customer_name,
        lead.phone,
        lead.pax_count,
        lead.expected_date || now.slice(0, 10),
        lead.estimated_value,
        saleId,
        lead.notes,
        now,
        now,
      );

      this.db.run(
        `UPDATE leads SET status = 'CONVERTED', updated_at = ? WHERE id = ?`,
        now,
        lead.id,
      );

      return this.getBookingById(res.lastInsertRowid);
    });
  }

  // ==================== BOOKINGS / WORKSPACE KANBAN ====================
  listBookings(user: AuthenticatedRequestUser) {
    const baseSql = `
      SELECT
        b.*,
        t.name AS tour_name,
        t.code AS tour_code,
        t.tour_type AS tour_type,
        us.full_name AS sale_name,
        uo.full_name AS operator_name,
        ua.full_name AS accountant_name
      FROM bookings_tasks b
      LEFT JOIN tours t ON t.id = b.tour_id
      LEFT JOIN users us ON us.id = b.sale_id
      LEFT JOIN users uo ON uo.id = b.operator_id
      LEFT JOIN users ua ON ua.id = b.accountant_id
    `;

    if (user.role === Role.SALE) {
      return this.db.all(
        `${baseSql} WHERE b.sale_id = ? ORDER BY b.updated_at DESC`,
        user.id,
      );
    }

    if (user.role === Role.DIEU_HANH) {
      return this.db.all(
        `${baseSql}
         WHERE b.stage IN ('DIEU_TOUR', 'THU_CHI', 'XUAT_HOA_DON', 'HOAN_THANH')
            OR b.contract_status = 'APPROVED'
         ORDER BY b.updated_at DESC`,
      );
    }

    if (user.role === Role.KE_TOAN) {
      return this.db.all(
        `${baseSql}
         WHERE b.stage IN ('DIEU_TOUR', 'THU_CHI', 'XUAT_HOA_DON', 'HOAN_THANH')
            OR b.paid_amount > 0
         ORDER BY b.updated_at DESC`,
      );
    }

    return this.db.all(`${baseSql} ORDER BY b.updated_at DESC`);
  }

  getBookingById(id: number) {
    return this.db.get(
      `SELECT
        b.*,
        t.name AS tour_name,
        t.code AS tour_code,
        t.tour_type AS tour_type,
        us.full_name AS sale_name,
        uo.full_name AS operator_name,
        ua.full_name AS accountant_name
       FROM bookings_tasks b
       LEFT JOIN tours t ON t.id = b.tour_id
       LEFT JOIN users us ON us.id = b.sale_id
       LEFT JOIN users uo ON uo.id = b.operator_id
       LEFT JOIN users ua ON ua.id = b.accountant_id
       WHERE b.id = ?`,
      id,
    );
  }

  createBooking(user: AuthenticatedRequestUser, dto: CreateBookingDto) {
    const now = new Date().toISOString();
    const bookingCode = `BK-2026-${Math.floor(100 + Math.random() * 899)}`;
    const res = this.db.run(
      `INSERT INTO bookings_tasks (
        booking_code, tour_id, customer_name, customer_phone, pax_count,
        departure_date, total_amount, deposit_amount, paid_amount, stage, contract_status,
        sale_id, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'CHOT_KHACH', 'DRAFT', ?, ?, ?, ?)`,
      bookingCode,
      dto.tourId ?? null,
      dto.customerName.trim(),
      dto.customerPhone.trim(),
      dto.paxCount,
      dto.departureDate,
      dto.totalAmount,
      dto.depositAmount ?? 0,
      0,
      user.role === Role.SALE ? user.id : null,
      dto.notes?.trim() || null,
      now,
      now,
    );
    return this.getBookingById(res.lastInsertRowid);
  }

  updateBooking(
    user: AuthenticatedRequestUser,
    bookingId: number,
    dto: UpdateBookingDto,
  ) {
    const booking = this.db.get<{
      id: number;
      stage: BookingStage;
      sale_id: number | null;
      operator_id: number | null;
      accountant_id: number | null;
      customer_name: string;
      customer_phone: string;
      pax_count: number;
      departure_date: string;
      total_amount: number;
      deposit_amount: number;
      guide_name: string | null;
      vehicle_info: string | null;
      hotel_info: string | null;
      invoice_number: string | null;
      notes: string | null;
    }>('SELECT * FROM bookings_tasks WHERE id = ?', bookingId);

    if (!booking) {
      throw new NotFoundException('Không tìm thấy hồ sơ Booking.');
    }

    this.assertCanEditBooking(user, booking);

    const now = new Date().toISOString();
    const nextOperatorId =
      dto.operatorId ??
      (user.role === Role.DIEU_HANH && !booking.operator_id
        ? user.id
        : booking.operator_id);
    const nextAccountantId =
      dto.accountantId ??
      (user.role === Role.KE_TOAN && !booking.accountant_id
        ? user.id
        : booking.accountant_id);

    this.db.run(
      `UPDATE bookings_tasks SET
        customer_name = ?,
        customer_phone = ?,
        pax_count = ?,
        departure_date = ?,
        total_amount = ?,
        deposit_amount = ?,
        guide_name = ?,
        vehicle_info = ?,
        hotel_info = ?,
        invoice_number = ?,
        operator_id = ?,
        accountant_id = ?,
        notes = ?,
        updated_at = ?
       WHERE id = ?`,
      dto.customerName?.trim() ?? booking.customer_name,
      dto.customerPhone?.trim() ?? booking.customer_phone,
      dto.paxCount ?? booking.pax_count,
      dto.departureDate ?? booking.departure_date,
      dto.totalAmount ?? booking.total_amount,
      dto.depositAmount ?? booking.deposit_amount,
      dto.guideName !== undefined ? dto.guideName.trim() || null : booking.guide_name,
      dto.vehicleInfo !== undefined ? dto.vehicleInfo.trim() || null : booking.vehicle_info,
      dto.hotelInfo !== undefined ? dto.hotelInfo.trim() || null : booking.hotel_info,
      dto.invoiceNumber !== undefined ? dto.invoiceNumber.trim() || null : booking.invoice_number,
      nextOperatorId,
      nextAccountantId,
      dto.notes !== undefined ? dto.notes.trim() || null : booking.notes,
      now,
      bookingId,
    );

    return this.getBookingById(bookingId);
  }

  advanceBookingStage(
    user: AuthenticatedRequestUser,
    bookingId: number,
    dto: AdvanceBookingDto,
  ) {
    const booking = this.db.get<{
      id: number;
      booking_code: string;
      stage: BookingStage;
      contract_status: string;
      sale_id: number | null;
      operator_id: number | null;
      accountant_id: number | null;
      guide_name: string | null;
      invoice_number: string | null;
    }>('SELECT * FROM bookings_tasks WHERE id = ?', bookingId);

    if (!booking) {
      throw new NotFoundException('Không tìm thấy hồ sơ Booking.');
    }

    this.assertCanEditBooking(user, booking);

    const currentIdx = STAGE_ORDER.indexOf(booking.stage);
    const targetIdx = STAGE_ORDER.indexOf(dto.targetStage);
    if (targetIdx === currentIdx) {
      return this.getBookingById(bookingId);
    }

    if (
      booking.stage === BookingStage.CHOT_KHACH &&
      dto.targetStage === BookingStage.DIEU_TOUR &&
      booking.contract_status === 'PENDING_APPROVAL'
    ) {
      throw new BadRequestException(
        'Hợp đồng đang chờ Giám đốc phê duyệt trước khi chuyển sang khâu Điều tour.',
      );
    }

    if (
      booking.stage === BookingStage.CHOT_KHACH &&
      dto.targetStage === BookingStage.DIEU_TOUR &&
      booking.contract_status === 'REJECTED'
    ) {
      throw new BadRequestException(
        'Hợp đồng đã bị Giám đốc từ chối. Vui lòng điều chỉnh và gửi duyệt lại.',
      );
    }

    if (dto.targetStage === BookingStage.HOAN_THANH) {
      const inv = dto.invoiceNumber?.trim() || booking.invoice_number;
      if (!inv) {
        throw new BadRequestException(
          'Vui lòng nhập số hóa đơn VAT trước khi hoàn tất hồ sơ.',
        );
      }
      const now = new Date().toISOString();
      this.db.run(
        `UPDATE bookings_tasks
         SET stage = 'HOAN_THANH', invoice_number = ?, invoice_issued_at = COALESCE(invoice_issued_at, ?),
             accountant_id = COALESCE(accountant_id, ?), updated_at = ?
         WHERE id = ?`,
        inv,
        now,
        user.role === Role.KE_TOAN ? user.id : booking.accountant_id,
        now,
        bookingId,
      );
      return this.getBookingById(bookingId);
    }

    const now = new Date().toISOString();
    const operatorId =
      user.role === Role.DIEU_HANH && !booking.operator_id
        ? user.id
        : booking.operator_id;
    const accountantId =
      user.role === Role.KE_TOAN && !booking.accountant_id
        ? user.id
        : booking.accountant_id;

    this.db.run(
      `UPDATE bookings_tasks
       SET stage = ?, operator_id = ?, accountant_id = ?, updated_at = ?
       WHERE id = ?`,
      dto.targetStage,
      operatorId,
      accountantId,
      now,
      bookingId,
    );

    return this.getBookingById(bookingId);
  }

  private assertCanEditBooking(
    user: AuthenticatedRequestUser,
    booking: { stage: BookingStage; sale_id: number | null },
  ): void {
    if (user.role === Role.ADMIN || user.role === Role.QUAN_LY) {
      return;
    }
    if (user.role === Role.SALE) {
      if (booking.sale_id !== user.id) {
        throw new ForbiddenException('Bạn chỉ được xử lý Booking của mình.');
      }
      if (booking.stage !== BookingStage.CHOT_KHACH) {
        throw new ForbiddenException(
          'Booking đã chuyển khỏi khâu Chốt khách.',
        );
      }
      return;
    }
    if (user.role === Role.DIEU_HANH) {
      if (booking.stage !== BookingStage.DIEU_TOUR) {
        throw new ForbiddenException(
          'Điều hành chỉ xử lý công việc tại khâu Điều tour.',
        );
      }
      return;
    }
    if (user.role === Role.KE_TOAN) {
      if (
        booking.stage !== BookingStage.THU_CHI &&
        booking.stage !== BookingStage.XUAT_HOA_DON
      ) {
        throw new ForbiddenException(
          'Kế toán chỉ xử lý công việc tại khâu Thu/Chi và Xuất hóa đơn.',
        );
      }
      return;
    }
    throw new ForbiddenException('Không có quyền thao tác.');
  }

  // ==================== APPROVAL CENTER ====================
  listApprovals(user: AuthenticatedRequestUser, status?: string) {
    const whereClauses: string[] = [];
    const params: unknown[] = [];

    if (
      user.role !== Role.ADMIN &&
      user.role !== Role.QUAN_LY
    ) {
      whereClauses.push('a.requested_by = ?');
      params.push(user.id);
    }

    if (status && status !== 'ALL') {
      whereClauses.push('a.status = ?');
      params.push(status);
    }

    const whereSql =
      whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';

    return this.db.all(
      `SELECT
        a.*,
        u.full_name AS requester_name,
        u.role AS requester_role,
        ur.full_name AS reviewer_name,
        b.booking_code AS booking_code,
        b.customer_name AS booking_customer
       FROM approvals a
       LEFT JOIN users u ON u.id = a.requested_by
       LEFT JOIN users ur ON ur.id = a.reviewed_by
       LEFT JOIN bookings_tasks b ON b.id = a.booking_id
       ${whereSql}
       ORDER BY CASE WHEN a.status = 'PENDING' THEN 0 ELSE 1 END, a.created_at DESC`,
      ...params,
    );
  }

  createApproval(user: AuthenticatedRequestUser, dto: CreateApprovalDto) {
    if (dto.type === ApprovalType.HOP_DONG && user.role === Role.DIEU_HANH) {
      throw new ForbiddenException('Điều hành không tạo đề xuất duyệt Hợp đồng.');
    }

    const prefix =
      dto.type === ApprovalType.PHIEU_CHI
        ? 'PC'
        : dto.type === ApprovalType.HOP_DONG
          ? 'HD'
          : 'TU';
    const code = `${prefix}-2026-${Math.floor(100 + Math.random() * 899)}`;
    const now = new Date().toISOString();

    return this.db.transaction(() => {
      const res = this.db.run(
        `INSERT INTO approvals (code, type, title, description, amount, booking_id, requested_by, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING', ?)`,
        code,
        dto.type,
        dto.title.trim(),
        dto.description?.trim() || null,
        dto.amount,
        dto.bookingId ?? null,
        user.id,
        now,
      );

      if (dto.type === ApprovalType.HOP_DONG && dto.bookingId) {
        this.db.run(
          `UPDATE bookings_tasks SET contract_status = 'PENDING_APPROVAL', updated_at = ? WHERE id = ?`,
          now,
          dto.bookingId,
        );
      }

      return this.db.get(
        `SELECT a.*, u.full_name AS requester_name, u.role AS requester_role, b.booking_code
         FROM approvals a
         LEFT JOIN users u ON u.id = a.requested_by
         LEFT JOIN bookings_tasks b ON b.id = a.booking_id
         WHERE a.id = ?`,
        res.lastInsertRowid,
      );
    });
  }

  reviewApproval(
    admin: AuthenticatedRequestUser,
    approvalId: number,
    dto: ReviewApprovalDto,
  ) {
    if (admin.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Chỉ Giám đốc (Admin) mới có quyền phê duyệt tài chính & hợp đồng.',
      );
    }

    const approval = this.db.get<{
      id: number;
      code: string;
      type: ApprovalType;
      title: string;
      amount: number;
      booking_id: number | null;
      status: ApprovalStatus;
    }>('SELECT * FROM approvals WHERE id = ?', approvalId);

    if (!approval) {
      throw new NotFoundException('Không tìm thấy phiếu trình duyệt.');
    }

    if (approval.status !== ApprovalStatus.PENDING) {
      throw new BadRequestException('Phiếu này đã được xử lý trước đó.');
    }

    const now = new Date().toISOString();

    return this.db.transaction(() => {
      this.db.run(
        `UPDATE approvals
         SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = ?
         WHERE id = ?`,
        dto.decision,
        admin.id,
        dto.reviewNote?.trim() || null,
        now,
        approvalId,
      );

      if (approval.type === ApprovalType.HOP_DONG && approval.booking_id) {
        this.db.run(
          `UPDATE bookings_tasks SET contract_status = ?, updated_at = ? WHERE id = ?`,
          dto.decision === ApprovalStatus.APPROVED ? 'APPROVED' : 'REJECTED',
          now,
          approval.booking_id,
        );
      }

      if (
        dto.decision === ApprovalStatus.APPROVED &&
        (approval.type === ApprovalType.PHIEU_CHI ||
          approval.type === ApprovalType.TAM_UNG) &&
        approval.amount > 0
      ) {
        this.db.run(
          `INSERT INTO financial_transactions (booking_id, approval_id, tx_type, category, amount, tx_date, description, created_by, created_at)
           VALUES (?, ?, 'CHI', ?, ?, ?, ?, ?, ?)`,
          approval.booking_id,
          approval.id,
          approval.type === ApprovalType.TAM_UNG
            ? 'Tạm ứng điều tour'
            : 'Phiếu chi đã duyệt',
          approval.amount,
          now.slice(0, 10),
          `${approval.code}: ${approval.title}`,
          admin.id,
          now,
        );
      }

      this.db.run(
        `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        admin.id,
        dto.decision === ApprovalStatus.APPROVED
          ? 'APPROVE_REQUEST'
          : 'REJECT_REQUEST',
        approval.code,
        `${dto.decision} ${approval.title} (${formatVND(approval.amount)})`,
        now,
      );

      return this.db.get(
        `SELECT a.*, u.full_name AS requester_name, ur.full_name AS reviewer_name, b.booking_code
         FROM approvals a
         LEFT JOIN users u ON u.id = a.requested_by
         LEFT JOIN users ur ON ur.id = a.reviewed_by
         LEFT JOIN bookings_tasks b ON b.id = a.booking_id
         WHERE a.id = ?`,
        approvalId,
      );
    });
  }

  // ==================== FINANCE & REPORTS ====================
  listTransactions() {
    return this.db.all(`
      SELECT
        ft.*,
        b.booking_code,
        b.customer_name,
        u.full_name AS created_by_name
      FROM financial_transactions ft
      LEFT JOIN bookings_tasks b ON b.id = ft.booking_id
      LEFT JOIN users u ON u.id = ft.created_by
      ORDER BY ft.tx_date DESC, ft.id DESC
    `);
  }

  recordTransaction(user: AuthenticatedRequestUser, dto: RecordTransactionDto) {
    if (dto.txType === 'CHI' && user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Khoản chi bắt buộc phải gửi Phiếu chi để Giám đốc phê duyệt.',
      );
    }

    const now = new Date().toISOString();
    const txDate = dto.txDate || now.slice(0, 10);

    return this.db.transaction(() => {
      const res = this.db.run(
        `INSERT INTO financial_transactions (booking_id, approval_id, tx_type, category, amount, tx_date, description, created_by, created_at)
         VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
        dto.bookingId ?? null,
        dto.txType,
        dto.category.trim(),
        dto.amount,
        txDate,
        dto.description?.trim() || null,
        user.id,
        now,
      );

      if (dto.txType === 'THU' && dto.bookingId) {
        this.db.run(
          `UPDATE bookings_tasks
           SET paid_amount = paid_amount + ?,
               accountant_id = COALESCE(accountant_id, ?),
               updated_at = ?
           WHERE id = ?`,
          dto.amount,
          user.id,
          now,
          dto.bookingId,
        );
      }

      return this.db.get(
        `SELECT ft.*, b.booking_code, u.full_name AS created_by_name
         FROM financial_transactions ft
         LEFT JOIN bookings_tasks b ON b.id = ft.booking_id
         LEFT JOIN users u ON u.id = ft.created_by
         WHERE ft.id = ?`,
        res.lastInsertRowid,
      );
    });
  }

  listAuditLogs() {
    return this.db.all(`
      SELECT a.*, u.username, u.full_name, u.role
      FROM audit_logs a
      LEFT JOIN users u ON u.id = a.actor_id
      ORDER BY a.id DESC
      LIMIT 50
    `);
  }
}
