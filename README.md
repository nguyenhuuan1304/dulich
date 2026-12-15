# My Quy Nhơn Tourist — Internal Travel ERP System

Hệ thống Quản trị & Điều hành Tour Nội bộ (Full-stack: React + Vite + shadcn/ui + React Query + NestJS + SQLite).

## Khởi chạy hệ thống

### 1. Backend (NestJS + SQLite)
Database SQLite được tự động khởi tạo tại `backend/data/travel_erp.db` và chỉ seed duy nhất tài khoản **Root Giám đốc** ngay khi server khởi động.

```bash
cd backend
npm run start:dev
```
Backend mặc định chạy tại: `http://localhost:3000/api`

### 2. Frontend (React + Vite + Tailwind CSS + shadcn/ui)
```bash
cd frontend
npm run dev
```
Frontend mặc định chạy tại: `http://localhost:5173` (đã cấu hình proxy `/api` sang `http://localhost:3000`).

## Tài khoản khởi tạo sẵn trong Database

| Vai trò | Tên đăng nhập | Mật khẩu | Ghi chú |
|---|---|---|---|
| **Giám đốc (Root Admin)** | `admin.giamdoc` | `Admin@1234` | Tài khoản duy nhất khởi tạo sẵn. Dùng tài khoản này để tạo nhân sự (Sale, Điều hành, Kế toán, Quản lý chung), sản phẩm Tour và Lead mới. |
