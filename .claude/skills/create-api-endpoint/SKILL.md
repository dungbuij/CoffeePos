---
name: create-api-endpoint
description: Tạo API endpoint mới (route, validate input, service, phân quyền, test, cập nhật api-spec). Dùng khi cần thêm hoặc sửa endpoint như /api/orders, /api/menu-items.
---

# Tạo API endpoint

1. Xác định: method, path, quyền truy cập (`admin`/`cashier`), request body, response.
2. Viết schema validate input (vd. zod) — từ chối dữ liệu sai với mã 400.
3. Kiểm tra quyền ở đầu handler (401/403).
4. Đặt logic trong `services/`, handler chỉ điều phối.
5. Nếu liên quan tiền: tính lại giá từ DB, dùng integer, bọc trong transaction khi ghi nhiều bảng.
6. Trả về format `{ data, error, meta }`.
7. Viết test: thành công, input sai, không có quyền, không tìm thấy.
8. Thêm endpoint vào `.claude/docs/api-spec.md`.

Tuân thủ `.claude/rules/backend-api.md` và `.claude/rules/security.md`.
