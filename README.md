# My Quy Nhơn Tourist — Internal Travel ERP System

Hệ thống Quản trị & Điều hành Tour Nội bộ (Full-stack: React + Vite + NestJS + SQLite).

## Khởi chạy hệ thống

### 1. Backend (NestJS + SQLite)
Database SQLite được tự động khởi tạo tại `backend/data/travel_erp.db` cùng tài khoản Root Giám đốc và dữ liệu mẫu ngay khi server khởi động.

```bash
cd backend
npm run start:dev
```
Backend mặc định chạy tại: `http://localhost:3000/api`

### 2. Frontend (React + Vite + Tailwind CSS)
```bash
cd frontend
npm run dev
```
Frontend mặc định chạy tại: `http://localhost:5173` (đã cấu hình proxy `/api` sang `http://localhost:3000`).

## Tài khoản khởi tạo sẵn trong Database

| Vai trò | Tên đăng nhập | Mật khẩu | Ghi chú |
|---|---|---|---|
| **Giám đốc (Root Admin)** | `admin.giamdoc` | `Admin@1234` | Executive Dashboard, Trung tâm Phê duyệt, Phân bổ Lead, Quản lý Nhân sự |
| **Sale (Lần đầu đăng nhập)** | `sale.an` | `User@1234` | Bắt buộc đổi mật khẩu tại `/first-change-password` trước khi vào Workspace |
| **Sale (Đang hoạt động)** | `sale.bao` | `User@1234` | Chỉ thấy Lead & Booking được giao cho mình |
| **Điều hành Tour** | `dieuhanh.tuan` | `User@1234` | Điều phối HDV, xe, khách sạn & đề xuất tạm ứng tại khâu Điều tour |
| **Kế toán** | `ketoan.ha` | `User@1234` | Ghi nhận Thu, trình Giám đốc duyệt Phiếu chi & Xuất hóa đơn VAT |
| **Quản lý chung** | `quanly.linh` | `User@1234` | Giám sát vận hành toàn quy trình (không có quyền quản lý tài khoản / duyệt chi) |
| **Đã khóa (Demo)** | `quanly.nam` | `User@1234` | Tài khoản bị khóa truy cập |
