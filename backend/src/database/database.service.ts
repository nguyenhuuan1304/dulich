import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as fs from 'node:fs';
import * as path from 'node:path';

interface SqliteStatement {
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private db!: SqliteDatabase;

  onModuleInit(): void {
    const dbPath =
      process.env.DB_PATH ||
      path.join(process.cwd(), 'data', 'travel_erp.db');

    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { DatabaseSync } = require('node:sqlite') as {
      DatabaseSync: new (path: string) => SqliteDatabase;
    };

    this.db = new DatabaseSync(dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.db.exec('PRAGMA journal_mode = WAL;');

    this.initSchema();
    this.seedInitialData();
  }

  onModuleDestroy(): void {
    if (this.db) {
      this.db.close();
    }
  }

  get connection(): SqliteDatabase {
    return this.db;
  }

  exec(sql: string): void {
    this.db.exec(sql);
  }

  run(
    sql: string,
    ...params: unknown[]
  ): { changes: number; lastInsertRowid: number } {
    const result = this.db.prepare(sql).run(...params);
    return {
      changes: Number(result.changes),
      lastInsertRowid: Number(result.lastInsertRowid),
    };
  }

  get<T = Record<string, unknown>>(
    sql: string,
    ...params: unknown[]
  ): T | undefined {
    return this.db.prepare(sql).get(...params) as T | undefined;
  }

  all<T = Record<string, unknown>>(sql: string, ...params: unknown[]): T[] {
    return this.db.prepare(sql).all(...params) as T[];
  }

  transaction<T>(fn: () => T): T {
    this.db.exec('BEGIN');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL,
        phone TEXT,
        email TEXT,
        role TEXT NOT NULL CHECK (role IN ('ADMIN', 'SALE', 'DIEU_HANH', 'KE_TOAN', 'QUAN_LY')),
        is_root INTEGER NOT NULL DEFAULT 0,
        must_change_password INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED')),
        last_login_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS tours (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        tour_type TEXT NOT NULL CHECK (tour_type IN ('GHEP', 'DOAN')),
        duration TEXT NOT NULL,
        price_per_pax INTEGER NOT NULL,
        departure_schedule TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'PAUSED')),
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS leads (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        phone TEXT NOT NULL,
        source TEXT NOT NULL,
        interested_tour_id INTEGER REFERENCES tours(id) ON DELETE SET NULL,
        pax_count INTEGER NOT NULL DEFAULT 2,
        expected_date TEXT,
        estimated_value INTEGER NOT NULL DEFAULT 0,
        assigned_sale_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        status TEXT NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'ASSIGNED', 'CONTACTED', 'CONVERTED', 'LOST')),
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bookings_tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_code TEXT NOT NULL UNIQUE,
        lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
        tour_id INTEGER REFERENCES tours(id) ON DELETE SET NULL,
        customer_name TEXT NOT NULL,
        customer_phone TEXT NOT NULL,
        pax_count INTEGER NOT NULL DEFAULT 1,
        departure_date TEXT NOT NULL,
        total_amount INTEGER NOT NULL DEFAULT 0,
        deposit_amount INTEGER NOT NULL DEFAULT 0,
        paid_amount INTEGER NOT NULL DEFAULT 0,
        stage TEXT NOT NULL DEFAULT 'CHOT_KHACH' CHECK (stage IN ('CHOT_KHACH', 'DIEU_TOUR', 'THU_CHI', 'XUAT_HOA_DON', 'HOAN_THANH')),
        contract_status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (contract_status IN ('DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED')),
        sale_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        operator_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        accountant_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        guide_name TEXT,
        vehicle_info TEXT,
        hotel_info TEXT,
        invoice_number TEXT,
        invoice_issued_at TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS approvals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        type TEXT NOT NULL CHECK (type IN ('PHIEU_CHI', 'HOP_DONG', 'TAM_UNG')),
        title TEXT NOT NULL,
        description TEXT,
        amount INTEGER NOT NULL DEFAULT 0,
        booking_id INTEGER REFERENCES bookings_tasks(id) ON DELETE SET NULL,
        requested_by INTEGER NOT NULL REFERENCES users(id),
        status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
        reviewed_by INTEGER REFERENCES users(id),
        review_note TEXT,
        created_at TEXT NOT NULL,
        reviewed_at TEXT
      );

      CREATE TABLE IF NOT EXISTS financial_transactions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_id INTEGER REFERENCES bookings_tasks(id) ON DELETE SET NULL,
        approval_id INTEGER REFERENCES approvals(id) ON DELETE SET NULL,
        tx_type TEXT NOT NULL CHECK (tx_type IN ('THU', 'CHI')),
        category TEXT NOT NULL,
        amount INTEGER NOT NULL,
        tx_date TEXT NOT NULL,
        description TEXT,
        created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
        action TEXT NOT NULL,
        target TEXT,
        detail TEXT,
        created_at TEXT NOT NULL
      );
    `);
  }

  private seedInitialData(): void {
    const now = new Date().toISOString();
    const rootExists = this.get<{ id: number }>(
      'SELECT id FROM users WHERE is_root = 1 LIMIT 1',
    );

    if (!rootExists) {
      const rootPassword = process.env.ROOT_DEFAULT_PASSWORD || 'Admin@1234';
      const rootHash = bcrypt.hashSync(rootPassword, 10);
      this.run(
        `INSERT INTO users (username, password_hash, full_name, phone, email, role, is_root, must_change_password, status, last_login_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'ADMIN', 1, 0, 'ACTIVE', ?, ?, ?)`,
        'admin.giamdoc',
        rootHash,
        'Nguyễn Hoàng Minh',
        '0905 111 888',
        'giamdoc@myquynhontourist.vn',
        new Date(Date.now() - 10 * 60 * 1000).toISOString(),
        now,
        now,
      );
    }

    const userCount = this.get<{ count: number }>(
      'SELECT COUNT(*) as count FROM users',
    );
    if (userCount && userCount.count > 1) {
      return;
    }

    const staffHash = bcrypt.hashSync('User@1234', 10);

    // Seed staff accounts covering all 4 roles + first-login & locked states
    const insertUser = (
      username: string,
      fullName: string,
      phone: string,
      role: string,
      mustChange: number,
      status: string,
      lastLoginAt: string | null,
    ): number => {
      const res = this.run(
        `INSERT INTO users (username, password_hash, full_name, phone, email, role, is_root, must_change_password, status, last_login_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
        username,
        staffHash,
        fullName,
        phone,
        `${username}@myquynhontourist.vn`,
        role,
        mustChange,
        status,
        lastLoginAt,
        now,
        now,
      );
      return res.lastInsertRowid;
    };

    const saleBaoId = insertUser(
      'sale.bao',
      'Phạm Quốc Bảo',
      '0914 552 309',
      'SALE',
      0,
      'ACTIVE',
      new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
    );
    const saleAnId = insertUser(
      'sale.an',
      'Nguyễn Văn An',
      '0905 441 218',
      'SALE',
      1, // Chờ đổi mật khẩu lần đầu
      'ACTIVE',
      null,
    );
    const dieuhanhTuanId = insertUser(
      'dieuhanh.tuan',
      'Trần Minh Tuấn',
      '0935 802 145',
      'DIEU_HANH',
      0,
      'ACTIVE',
      new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(),
    );
    const ketoanHaId = insertUser(
      'ketoan.ha',
      'Lê Thị Thu Hà',
      '0982 419 770',
      'KE_TOAN',
      0,
      'ACTIVE',
      new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
    );
    const quanlyLinhId = insertUser(
      'quanly.linh',
      'Võ Thị Mỹ Linh',
      '0918 773 412',
      'QUAN_LY',
      0,
      'ACTIVE',
      new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
    );
    insertUser(
      'quanly.nam',
      'Nguyễn Hoàng Nam',
      '0909 321 654',
      'QUAN_LY',
      0,
      'LOCKED',
      '2026-11-12T08:30:00.000Z',
    );

    const rootUser = this.get<{ id: number }>(
      'SELECT id FROM users WHERE is_root = 1 LIMIT 1',
    );
    const rootId = rootUser?.id ?? 1;

    // Seed Tours
    const insertTour = (
      code: string,
      name: string,
      tourType: string,
      duration: string,
      price: number,
      schedule: string,
    ): number => {
      return this.run(
        `INSERT INTO tours (code, name, tour_type, duration, price_per_pax, departure_schedule, status, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`,
        code,
        name,
        tourType,
        duration,
        price,
        schedule,
        now,
      ).lastInsertRowid;
    };

    const tourKyCo = insertTour(
      'MQN-KCEO-01',
      'Tour Kỳ Co - Eo Gió - Tịnh Xá Ngọc Hòa',
      'GHEP',
      '1 Ngày',
      780000,
      'Khởi hành hằng ngày (07:30)',
    );
    const tourPhuYen = insertTour(
      'MQN-PY-02',
      'Tour Quy Nhơn - Phú Yên Hoa Vàng Cỏ Xanh',
      'GHEP',
      '3 Ngày 2 Đêm',
      3250000,
      'Thứ 5 & Thứ 7 hằng tuần',
    );
    const tourCuLaoXanh = insertTour(
      'MQN-CLX-03',
      'Tour Đảo Cù Lao Xanh Trọn Gói',
      'GHEP',
      '1 Ngày',
      850000,
      'Khởi hành hằng ngày (07:00)',
    );
    const tourDoanMice = insertTour(
      'MQN-DOAN-04',
      'Tour Đoàn Team Building Quy Nhơn - FLC Resort',
      'DOAN',
      '4 Ngày 3 Đêm',
      4650000,
      'Theo yêu cầu doanh nghiệp',
    );

    // Seed Leads (both unassigned for Giám đốc allocation & assigned to Sale)
    const insertLead = (
      name: string,
      phone: string,
      source: string,
      tourId: number,
      pax: number,
      expectedDate: string,
      value: number,
      saleId: number | null,
      status: string,
      notes: string,
    ): number => {
      return this.run(
        `INSERT INTO leads (customer_name, phone, source, interested_tour_id, pax_count, expected_date, estimated_value, assigned_sale_id, status, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        name,
        phone,
        source,
        tourId,
        pax,
        expectedDate,
        value,
        saleId,
        status,
        notes,
        now,
        now,
      ).lastInsertRowid;
    };

    insertLead(
      'Công ty TNHH Minh Phát Hà Nội',
      '0912 884 510',
      'AI Chatbot',
      tourDoanMice,
      45,
      '2026-12-26',
      209250000,
      null,
      'NEW',
      'Yêu cầu báo giá đoàn 45 người, gala dinner bãi biển.',
    );
    insertLead(
      'Chị Trần Ngọc Mai',
      '0903 771 922',
      'Facebook Fanpage',
      tourPhuYen,
      6,
      '2026-12-22',
      19500000,
      null,
      'NEW',
      'Gia đình có 2 trẻ nhỏ, cần xe 7 chỗ riêng.',
    );
    insertLead(
      'Anh Lê Hữu Phước',
      '0987 112 340',
      'Zalo OA',
      tourKyCo,
      12,
      '2026-12-20',
      9360000,
      saleBaoId,
      'CONTACTED',
      'Đã gửi lịch trình chi tiết, chờ chốt cọc 30%.',
    );
    const leadConvertedId = insertLead(
      'Đoàn FPT Software Đà Nẵng',
      '0905 667 899',
      'Hotline',
      tourDoanMice,
      32,
      '2026-12-19',
      148800000,
      saleBaoId,
      'CONVERTED',
      'Đã thống nhất chương trình Team Building.',
    );
    insertLead(
      'Nhóm bạn Ms. Thảo Vy',
      '0934 512 008',
      'Facebook Fanpage',
      tourCuLaoXanh,
      8,
      '2026-12-24',
      6800000,
      saleAnId,
      'ASSIGNED',
      'Khách hỏi combo cano + lặn ngắm san hô.',
    );

    // Seed Bookings across the 4 Kanban stages
    const insertBooking = (data: {
      code: string;
      leadId: number | null;
      tourId: number;
      customerName: string;
      phone: string;
      pax: number;
      departureDate: string;
      totalAmount: number;
      depositAmount: number;
      paidAmount: number;
      stage: string;
      contractStatus: string;
      saleId: number;
      operatorId: number | null;
      accountantId: number | null;
      guideName?: string;
      vehicleInfo?: string;
      hotelInfo?: string;
      invoiceNumber?: string;
      invoiceAt?: string;
      notes?: string;
    }): number => {
      return this.run(
        `INSERT INTO bookings_tasks (
          booking_code, lead_id, tour_id, customer_name, customer_phone, pax_count,
          departure_date, total_amount, deposit_amount, paid_amount, stage, contract_status,
          sale_id, operator_id, accountant_id, guide_name, vehicle_info, hotel_info,
          invoice_number, invoice_issued_at, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        data.code,
        data.leadId,
        data.tourId,
        data.customerName,
        data.phone,
        data.pax,
        data.departureDate,
        data.totalAmount,
        data.depositAmount,
        data.paidAmount,
        data.stage,
        data.contractStatus,
        data.saleId,
        data.operatorId,
        data.accountantId,
        data.guideName ?? null,
        data.vehicleInfo ?? null,
        data.hotelInfo ?? null,
        data.invoiceNumber ?? null,
        data.invoiceAt ?? null,
        data.notes ?? null,
        now,
        now,
      ).lastInsertRowid;
    };

    const bk1 = insertBooking({
      code: 'BK-2026-101',
      leadId: leadConvertedId,
      tourId: tourDoanMice,
      customerName: 'Đoàn FPT Software Đà Nẵng',
      phone: '0905 667 899',
      pax: 32,
      departureDate: '2026-12-19',
      totalAmount: 148800000,
      depositAmount: 45000000,
      paidAmount: 45000000,
      stage: 'CHOT_KHACH',
      contractStatus: 'PENDING_APPROVAL',
      saleId: saleBaoId,
      operatorId: null,
      accountantId: null,
      notes: 'Chờ Giám đốc duyệt hợp đồng đoàn 32 khách trước khi bàn giao Điều hành.',
    });

    const bk2 = insertBooking({
      code: 'BK-2026-102',
      leadId: null,
      tourId: tourPhuYen,
      customerName: 'Gia đình Anh Nguyễn Quốc Huy',
      phone: '0913 245 678',
      pax: 10,
      departureDate: '2026-12-18',
      totalAmount: 32500000,
      depositAmount: 10000000,
      paidAmount: 10000000,
      stage: 'DIEU_TOUR',
      contractStatus: 'APPROVED',
      saleId: saleBaoId,
      operatorId: dieuhanhTuanId,
      accountantId: null,
      guideName: 'HDV Võ Thành Đạt',
      vehicleInfo: 'Xe 16 chỗ 77B-024.68',
      hotelInfo: 'Anya Hotel Quy Nhơn (5 phòng)',
      notes: 'Đã xếp xe và khách sạn, chờ tạm ứng chi phí cano & vé tham quan.',
    });

    const bk3 = insertBooking({
      code: 'BK-2026-103',
      leadId: null,
      tourId: tourKyCo,
      customerName: 'Nhóm Vietcombank Bình Định',
      phone: '0989 331 552',
      pax: 24,
      departureDate: '2026-12-14',
      totalAmount: 18720000,
      depositAmount: 6000000,
      paidAmount: 12000000,
      stage: 'THU_CHI',
      contractStatus: 'APPROVED',
      saleId: saleAnId,
      operatorId: dieuhanhTuanId,
      accountantId: ketoanHaId,
      guideName: 'HDV Lê Minh Khoa',
      vehicleInfo: 'Xe 29 chỗ 77B-011.90',
      hotelInfo: 'Tour trong ngày',
      notes: 'Tour đã hoàn thành lịch trình. Còn thu phần còn lại 6.720.000đ & quyết toán cano.',
    });

    const bk4 = insertBooking({
      code: 'BK-2026-104',
      leadId: null,
      tourId: tourCuLaoXanh,
      customerName: 'Công ty Dược Bình Định (Bidiphar)',
      phone: '0256 384 6500',
      pax: 18,
      departureDate: '2026-12-11',
      totalAmount: 15300000,
      depositAmount: 5000000,
      paidAmount: 15300000,
      stage: 'XUAT_HOA_DON',
      contractStatus: 'APPROVED',
      saleId: saleBaoId,
      operatorId: dieuhanhTuanId,
      accountantId: ketoanHaId,
      guideName: 'HDV Trần Văn Hải',
      vehicleInfo: 'Cano cao tốc Hoàng Đạt 02',
      hotelInfo: 'Tour trong ngày',
      notes: 'Đã thu đủ 100%, khách yêu cầu xuất hóa đơn VAT 8%.',
    });

    insertBooking({
      code: 'BK-2026-100',
      leadId: null,
      tourId: tourPhuYen,
      customerName: 'Đoàn Ngân hàng ACB Chi nhánh QN',
      phone: '0905 998 112',
      pax: 28,
      departureDate: '2026-12-05',
      totalAmount: 91000000,
      depositAmount: 30000000,
      paidAmount: 91000000,
      stage: 'HOAN_THANH',
      contractStatus: 'APPROVED',
      saleId: saleBaoId,
      operatorId: dieuhanhTuanId,
      accountantId: ketoanHaId,
      guideName: 'HDV Võ Thành Đạt',
      vehicleInfo: 'Xe 35 chỗ 77B-039.12',
      hotelInfo: 'Sala Tuy Hòa Beach Hotel',
      invoiceNumber: 'VAT-2026-0089',
      invoiceAt: '2026-12-08T10:15:00.000Z',
      notes: 'Quyết toán hoàn tất.',
    });

    // Seed Approvals (Pending items for Director's Approval Center + quick counter)
    const insertApproval = (
      code: string,
      type: string,
      title: string,
      description: string,
      amount: number,
      bookingId: number | null,
      requestedBy: number,
      status: string,
      reviewedBy: number | null = null,
      reviewNote: string | null = null,
      reviewedAt: string | null = null,
    ): number => {
      return this.run(
        `INSERT INTO approvals (code, type, title, description, amount, booking_id, requested_by, status, reviewed_by, review_note, created_at, reviewed_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        code,
        type,
        title,
        description,
        amount,
        bookingId,
        requestedBy,
        status,
        reviewedBy,
        reviewNote,
        now,
        reviewedAt,
      ).lastInsertRowid;
    };

    insertApproval(
      'HD-2026-019',
      'HOP_DONG',
      'Duyệt Hợp đồng Đoàn FPT Software Đà Nẵng (32 khách)',
      'Hợp đồng trọn gói 4N3Đ FLC Quy Nhơn + Gala Dinner, chiết khấu 4% khách doanh nghiệp.',
      148800000,
      bk1,
      saleBaoId,
      'PENDING',
    );
    insertApproval(
      'TU-2026-024',
      'TAM_UNG',
      'Tạm ứng điều tour Gia đình Anh Huy (Vé + Cano + HDV)',
      'Chi tạm ứng đặt cọc cano Kỳ Co và vé tham quan Gành Đá Đĩa.',
      8500000,
      bk2,
      dieuhanhTuanId,
      'PENDING',
    );
    insertApproval(
      'PC-2026-031',
      'PHIEU_CHI',
      'Phiếu chi thanh toán Nhà xe Hoàng Gia (BK-2026-103)',
      'Thanh toán hợp đồng thuê xe 29 chỗ tuyến Quy Nhơn - Kỳ Co.',
      4200000,
      bk3,
      ketoanHaId,
      'PENDING',
    );
    insertApproval(
      'PC-2026-032',
      'PHIEU_CHI',
      'Phiếu chi Nhà hàng Hải Sản Coco Camp (BK-2026-103)',
      'Quyết toán bữa trưa 24 suất hải sản cho đoàn Vietcombank.',
      6480000,
      bk3,
      ketoanHaId,
      'PENDING',
    );
    insertApproval(
      'HD-2026-018',
      'HOP_DONG',
      'Hợp đồng Tour Đoàn Bidiphar (18 khách)',
      'Đã duyệt đơn giá ưu đãi đối tác địa phương.',
      15300000,
      bk4,
      saleBaoId,
      'APPROVED',
      rootId,
      'Đồng ý mức giá đối tác.',
      now,
    );

    // Seed 6 months of Financial Transactions for Executive Revenue/Profit Charts
    const monthlySeeds: Array<{
      month: string;
      thu: number;
      chi: number;
      noteThu: string;
      noteChi: string;
    }> = [
      {
        month: '2026-07',
        thu: 340000000,
        chi: 218000000,
        noteThu: 'Doanh thu tour hè tháng 7/2026',
        noteChi: 'Chi phí vận hành & đối tác tháng 7/2026',
      },
      {
        month: '2026-08',
        thu: 415000000,
        chi: 259000000,
        noteThu: 'Doanh thu tour đoàn & ghép tháng 8/2026',
        noteChi: 'Chi phí khách sạn, xe, cano tháng 8/2026',
      },
      {
        month: '2026-09',
        thu: 295000000,
        chi: 192000000,
        noteThu: 'Doanh thu tour tháng 9/2026',
        noteChi: 'Chi phí vận hành tháng 9/2026',
      },
      {
        month: '2026-10',
        thu: 368000000,
        chi: 230000000,
        noteThu: 'Doanh thu đoàn doanh nghiệp tháng 10/2026',
        noteChi: 'Chi phí dịch vụ & HDV tháng 10/2026',
      },
      {
        month: '2026-11',
        thu: 442000000,
        chi: 274000000,
        noteThu: 'Doanh thu MICE & tour ghép tháng 11/2026',
        noteChi: 'Chi phí lưu trú & vận chuyển tháng 11/2026',
      },
      {
        month: '2026-12',
        thu: 385000000,
        chi: 229000000,
        noteThu: 'Doanh thu các đoàn cuối năm tháng 12/2026',
        noteChi: 'Chi phí quyết toán tour tháng 12/2026',
      },
    ];

    for (const m of monthlySeeds) {
      this.run(
        `INSERT INTO financial_transactions (booking_id, approval_id, tx_type, category, amount, tx_date, description, created_by, created_at)
         VALUES (NULL, NULL, 'THU', 'Doanh thu Tour', ?, ?, ?, ?, ?)`,
        m.thu,
        `${m.month}-15`,
        m.noteThu,
        ketoanHaId,
        now,
      );
      this.run(
        `INSERT INTO financial_transactions (booking_id, approval_id, tx_type, category, amount, tx_date, description, created_by, created_at)
         VALUES (NULL, NULL, 'CHI', 'Giá vốn & Vận hành Tour', ?, ?, ?, ?, ?)`,
        m.chi,
        `${m.month}-18`,
        m.noteChi,
        ketoanHaId,
        now,
      );
    }

    // Add recent booking payment records linked to current bookings
    this.run(
      `INSERT INTO financial_transactions (booking_id, approval_id, tx_type, category, amount, tx_date, description, created_by, created_at)
       VALUES (?, NULL, 'THU', 'Đặt cọc Tour', 45000000, '2026-12-13', 'Thu cọc 30% đoàn FPT Software (BK-2026-101)', ?, ?)`,
      bk1,
      ketoanHaId,
      now,
    );
    this.run(
      `INSERT INTO financial_transactions (booking_id, approval_id, tx_type, category, amount, tx_date, description, created_by, created_at)
       VALUES (?, NULL, 'THU', 'Thanh toán Tour', 15300000, '2026-12-12', 'Thu đủ 100% Công ty Bidiphar (BK-2026-104)', ?, ?)`,
      bk4,
      ketoanHaId,
      now,
    );

    this.run(
      `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
       VALUES (?, 'SYSTEM_DEPLOY_SEED', 'ROOT_ADMIN', 'Khởi tạo hệ thống & tài khoản Root Giám đốc (admin.giamdoc)', ?)`,
      rootId,
      now,
    );
  }
}
