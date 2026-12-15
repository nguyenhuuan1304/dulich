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
      const res = this.run(
        `INSERT INTO users (username, password_hash, full_name, phone, email, role, is_root, must_change_password, status, last_login_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'ADMIN', 1, 0, 'ACTIVE', NULL, ?, ?)`,
        'admin.giamdoc',
        rootHash,
        'Nguyễn Hoàng Minh',
        '0905 111 888',
        'giamdoc@myquynhontourist.vn',
        now,
        now,
      );

      this.run(
        `INSERT INTO audit_logs (actor_id, action, target, detail, created_at)
         VALUES (?, 'SYSTEM_DEPLOY_SEED', 'ROOT_ADMIN', 'Khởi tạo hệ thống & tài khoản Root Giám đốc (admin.giamdoc)', ?)`,
        res.lastInsertRowid,
        now,
      );
    }
  }
}
