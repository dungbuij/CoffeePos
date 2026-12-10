# COFFEE POS

Ứng dụng web bán hàng (Point of Sale) cho quán cà phê: quản lý menu, tạo order, thanh toán, in hoá đơn, báo cáo doanh thu.

## Tech stack
- Frontend `web/`: Next.js 16 (App Router), React 19, TypeScript, Tailwind 4. Đọc `web/AGENTS.md` trước khi sửa code Next.js.
- Backend `server/`: Node.js, Express 5, TypeScript, zod, pg, JWT trong cookie httpOnly, bcrypt.
- Database: PostgreSQL 14 trên VPS, truy cập qua SSH tunnel (cổng local 15432). Xem `db/`.

## Lệnh thường dùng
Chạy riêng trong `server/` và `web/`:
- `npm install` — cài dependencies
- `npm run dev` — chạy dev (server: cổng 4100; web: cổng 3100)
- `npm run build` — build production
- `npm test` — chạy test (server, vitest)
- `npm run typecheck` — kiểm tra kiểu
- `npm run lint` — lint (web)

## Cấu trúc thư mục
```
server/src/
  routes/       # auth, catalog, orders, reports, bar
  services/     # pricing.ts (tính tiền, thuần), orders.ts (transaction tạo đơn)
  auth.ts, validation.ts, http.ts, db.ts, config.ts
web/src/
  app/          # login, checkout, receipt/[id], bar, history, products
  components/   # AppShell, ui.tsx
  lib/          # api, cart (logic giỏ hàng), format, roles, session, use-api
  types/        # Kiểu dữ liệu dùng chung
db/             # schema.sql, seed.sql, seed-sample.sql, setup-vps.sh
```

## Tài liệu dự án
Đọc khi cần, không cần nạp hết:
- [.claude/docs/architecture.md](.claude/docs/architecture.md) — kiến trúc tổng thể
- [.claude/docs/business-rules.md](.claude/docs/business-rules.md) — nghiệp vụ POS (order, giá, thanh toán)
- [.claude/docs/database-schema.md](.claude/docs/database-schema.md) — schema dữ liệu
- [.claude/docs/api-spec.md](.claude/docs/api-spec.md) — đặc tả API
- [.claude/docs/ui-guidelines.md](.claude/docs/ui-guidelines.md) — quy chuẩn giao diện

Quy tắc chi tiết nằm trong `.claude/rules/` (tự nạp theo loại file).

## Nguyên tắc quan trọng
- Tiền tệ là VND, lưu dạng **số nguyên** (không dùng float).
- Không commit `.env`, secret, API key.
- Mọi thay đổi nghiệp vụ phải cập nhật `.claude/docs/business-rules.md`.
