import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

describe('Travel ERP RBAC & Workflow (e2e)', () => {
  let app: INestApplication<App>;
  let adminToken: string;
  let saleNewToken: string;
  let operatorToken: string;
  let accountantToken: string;

  beforeAll(async () => {
    process.env.DB_PATH = ':memory:';
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('seeds Root Giám đốc account and allows login', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'admin.giamdoc', password: 'Admin@1234' })
      .expect(201);

    expect(res.body.user.username).toBe('admin.giamdoc');
    expect(res.body.user.role).toBe('ADMIN');
    expect(res.body.user.isRoot).toBe(true);
    expect(res.body.user.mustChangePassword).toBe(false);
    adminToken = res.body.accessToken;
  });

  it('allows Giám đốc to create a staff account with mustChangePassword=true', async () => {
    const res = await request(app.getHttpServer())
      .post('/api/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        username: 'sale.test1',
        fullName: 'Nhân viên Sale Test',
        phone: '0905123456',
        role: 'SALE',
        defaultPassword: 'User@1234',
      })
      .expect(201);

    expect(res.body.user.mustChangePassword).toBe(true);
    expect(res.body.user.role).toBe('SALE');
  });

  it('blocks newly created staff from accessing ERP data before first password change', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'sale.test1', password: 'User@1234' })
      .expect(201);

    expect(loginRes.body.user.mustChangePassword).toBe(true);
    const tempToken = loginRes.body.accessToken;

    const blocked = await request(app.getHttpServer())
      .get('/api/bookings')
      .set('Authorization', `Bearer ${tempToken}`)
      .expect(403);

    expect(blocked.body.code).toBe('MUST_CHANGE_PASSWORD');

    // Complete forced password change
    const changeRes = await request(app.getHttpServer())
      .post('/api/auth/first-change-password')
      .set('Authorization', `Bearer ${tempToken}`)
      .send({
        newPassword: 'NewSale@2026',
        confirmPassword: 'NewSale@2026',
      })
      .expect(201);

    expect(changeRes.body.user.mustChangePassword).toBe(false);
    saleNewToken = changeRes.body.accessToken;

    // Now bookings endpoint succeeds
    await request(app.getHttpServer())
      .get('/api/bookings')
      .set('Authorization', `Bearer ${saleNewToken}`)
      .expect(200);
  });

  it('enforces RBAC: staff cannot manage users or approve financial vouchers', async () => {
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${saleNewToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/dashboard/executive')
      .set('Authorization', `Bearer ${saleNewToken}`)
      .expect(403);
  });

  it('blocks locked accounts from logging in', async () => {
    await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'quanly.nam', password: 'User@1234' })
      .expect(403);
  });

  it('runs end-to-end approval & 4-stage workflow across Sale -> Điều hành -> Kế toán -> Giám đốc', async () => {
    // Login Điều hành & Kế toán
    const opRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'dieuhanh.tuan', password: 'User@1234' })
      .expect(201);
    operatorToken = opRes.body.accessToken;

    const accRes = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ username: 'ketoan.ha', password: 'User@1234' })
      .expect(201);
    accountantToken = accRes.body.accessToken;

    // 1. Sale creates a booking in CHOT_KHACH
    const bkRes = await request(app.getHttpServer())
      .post('/api/bookings')
      .set('Authorization', `Bearer ${saleNewToken}`)
      .send({
        customerName: 'Đoàn E2E Quy Nhơn',
        customerPhone: '0909888777',
        paxCount: 15,
        departureDate: '2026-12-30',
        totalAmount: 45000000,
        depositAmount: 15000000,
      })
      .expect(201);
    const bookingId = bkRes.body.id;

    // 2. Sale submits contract for Giám đốc approval
    const hopDongRes = await request(app.getHttpServer())
      .post('/api/approvals')
      .set('Authorization', `Bearer ${saleNewToken}`)
      .send({
        type: 'HOP_DONG',
        title: 'Hợp đồng Đoàn E2E Quy Nhơn',
        amount: 45000000,
        bookingId,
      })
      .expect(201);

    // Sale cannot self-approve
    await request(app.getHttpServer())
      .patch(`/api/approvals/${hopDongRes.body.id}/review`)
      .set('Authorization', `Bearer ${saleNewToken}`)
      .send({ decision: 'APPROVED' })
      .expect(403);

    // Giám đốc approves contract
    await request(app.getHttpServer())
      .patch(`/api/approvals/${hopDongRes.body.id}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ decision: 'APPROVED', reviewNote: 'OK duyệt' })
      .expect(200);

    // 3. Sale advances booking to DIEU_TOUR
    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/advance`)
      .set('Authorization', `Bearer ${saleNewToken}`)
      .send({ targetStage: 'DIEU_TOUR' })
      .expect(201);

    // 4. Điều hành updates vehicle/guide & advances to THU_CHI
    await request(app.getHttpServer())
      .patch(`/api/bookings/${bookingId}`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ guideName: 'HDV Minh', vehicleInfo: 'Xe 16 chỗ' })
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/advance`)
      .set('Authorization', `Bearer ${operatorToken}`)
      .send({ targetStage: 'THU_CHI' })
      .expect(201);

    // 5. Kế toán records payment, advances to XUAT_HOA_DON, then issues VAT invoice -> HOAN_THANH
    await request(app.getHttpServer())
      .post('/api/finance/transactions')
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({
        bookingId,
        txType: 'THU',
        category: 'Thu tiền tour',
        amount: 45000000,
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/advance`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ targetStage: 'XUAT_HOA_DON' })
      .expect(201);

    const doneRes = await request(app.getHttpServer())
      .post(`/api/bookings/${bookingId}/advance`)
      .set('Authorization', `Bearer ${accountantToken}`)
      .send({ targetStage: 'HOAN_THANH', invoiceNumber: 'VAT-2026-9999' })
      .expect(201);

    expect(doneRes.body.stage).toBe('HOAN_THANH');
    expect(doneRes.body.invoice_number).toBe('VAT-2026-9999');
  });
});
