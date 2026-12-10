# API spec

Server: `server/` (Express 5 + TypeScript), mặc định `http://localhost:4100`. Web gọi qua `/api/*` (Next.js rewrite sang `API_URL`).

**Swagger UI:** http://localhost:4100/api/docs/ (file OpenAPI 3.1: `/api/openapi.json`).
- Tài liệu được sinh từ [server/src/openapi.ts](../../server/src/openapi.ts). Phần body và query lấy trực tiếp từ schema zod trong `validation.ts`.
- Khi thêm endpoint, nhớ thêm vào `openapi.ts`. Test `openapi.test.ts` kiểm tra số endpoint.
- Ở production, Swagger UI chỉ bật khi đặt `API_DOCS=true`.

Response luôn có dạng `{ "data": ..., "error": null | { "code", "message", "details"? }, "meta": {...} }`.

Xác thực: JWT nằm trong cookie httpOnly `cp_token` (12 giờ), cũng nhận `Authorization: Bearer <token>`.
- Mỗi token có `jti` riêng. Khi đăng xuất, `jti` được lưu vào bảng `revoked_tokens` tới lúc token hết hạn, và mọi request đều kiểm tra bảng này. Vì vậy token đã đăng xuất không dùng lại được. Phiên khác của cùng user (ví dụ ở quầy khác) không bị ảnh hưởng.
- Token không có `jti` bị từ chối.
- Nếu không kiểm tra được bảng thu hồi (DB lỗi), request bị từ chối với lỗi 500 chứ không được cho qua.
Nhóm quyền:
- **SELLERS** = cashier, manager, admin
- **MANAGERS** = manager, admin
- **ADMIN** = admin
- **BAR** = barista

Server kiểm tra quyền cho mọi endpoint.

| Method | Path | Quyền | Mô tả |
|---|---|---|---|
| GET | /api/health | public | Kiểm tra server sống |
| POST | /api/auth/login | public | `{username, password}` → đặt cookie, trả user. Sai thì trả 401 với thông báo chung |
| POST | /api/auth/logout | public | Thu hồi token đang gửi kèm (cookie hoặc Bearer) và xoá cookie. Không có token hoặc token hỏng vẫn trả 200 |
| GET | /api/auth/me | đã đăng nhập | User hiện tại |
| GET | /api/categories | đã đăng nhập | Danh mục |
| GET | /api/products | đã đăng nhập | Danh sách món; `meta.surcharges` chứa phụ thu theo size (L = +6.000đ) |
| POST | /api/products | ADMIN | Thêm món |
| PATCH | /api/products/:id | ADMIN | Sửa `name`, `categoryId`, `basePrice`, `isAvailable`, `imageUrl`. Chỉ đổi trường được gửi lên. Trigger ghi lịch sử giá kèm người sửa |
| GET | /api/products/:id/price-history | ADMIN | Lịch sử đổi giá |
| POST | /api/orders | SELLERS | Tạo đơn (xem bên dưới) |
| GET | /api/orders | MANAGERS | Lọc `from,to` (YYYY-MM-DD, giờ VN, `from ≤ to`, sai thì trả 400), `channel`, `cashierId`, `q` (mã đơn), `page`, `pageSize`≤100. Tổng số đơn ở `meta.total` |
| GET | /api/orders/:id | SELLERS | Chi tiết đơn (in lại hoá đơn) |
| GET | /api/reports/summary | MANAGERS | Lọc `from,to,channel?,cashierId?` (`from ≤ to`, sai thì trả 400). Trả số liệu kỳ hiện tại và kỳ trước, đơn theo giờ (6–21h), theo kênh và top món |
| GET | /api/reports/cashiers | MANAGERS | Danh sách thu ngân cho bộ lọc |
| GET | /api/bar/orders | BAR | Đơn chờ pha và đơn đã pha trong 2 giờ gần nhất |
| PATCH | /api/bar/orders/:id | BAR | `{status: "pending" \| "done"}` để đánh dấu pha xong hoặc hoàn tác |

## POST /api/orders

Request:
```json
{ "channel": "counter|grabfood|shopeefood", "counterNo": 1, "items": [{ "productId": 1, "size": "S|M|L", "qty": 2 }] }
```

Quy tắc:
- Server **bỏ qua** mọi trường `price`/`total` client gửi lên. Giá luôn lấy từ DB, cộng phụ thu size.
- `qty` là số nguyên 1–50. Tổng số lượng một món (cộng mọi size) không được quá 50.
- Đơn có 1–30 dòng.
- Mã đơn có dạng `CP-YYYYMMDD-NNNN`, đánh số theo ngày giờ VN.

Response 201: chi tiết đơn.

Mã lỗi:

| HTTP | Mã lỗi | Khi nào |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Sai định dạng, đơn rỗng, hoặc `qty` không phải số nguyên 1–50. Chi tiết nằm trong `error.details` |
| 400 | `QTY_LIMIT` | Tổng một món vượt 50 |
| 400 | `UNKNOWN_PRODUCT` | Món không tồn tại |
| 409 | `SOLD_OUT` | Món đã hết |
| 401 | — | Chưa đăng nhập |
| 403 | — | Không đủ quyền |
