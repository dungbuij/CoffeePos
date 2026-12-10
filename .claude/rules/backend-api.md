---
paths:
  - "server/**/*"
  - "src/api/**/*"
  - "src/app/api/**/*"
---

# Quy tắc Backend / API

- RESTful: danh từ số nhiều (`/api/orders`, `/api/menu-items`), đúng HTTP method.
- Response thống nhất: `{ data, error, meta }`; mã lỗi HTTP đúng ngữ nghĩa (400, 401, 404, 409, 500).
- Validate toàn bộ input ở server (vd. zod) — không tin dữ liệu từ client, kể cả giá tiền.
- **Giá và tổng tiền luôn tính lại ở server** dựa trên DB, không lấy từ request.
- Tiền lưu kiểu integer (VND). Thời gian lưu UTC, hiển thị theo `Asia/Ho_Chi_Minh`.
- Thao tác tạo order + trừ kho phải nằm trong transaction.
- Cập nhật [api-spec](../docs/api-spec.md) khi thêm/sửa endpoint.
