# Bảo mật

- Không bao giờ commit hoặc in ra `.env`, mật khẩu, token, API key.
- Mật khẩu hash bằng bcrypt/argon2; không lưu plain text.
- Phân quyền theo vai trò: `admin` (quản lý menu, báo cáo), `cashier` (tạo order, thanh toán).
- Kiểm tra quyền ở server cho mọi endpoint, không chỉ ẩn nút ở UI.
- Chống SQL injection (dùng ORM/query có tham số), XSS (không dùng `dangerouslySetInnerHTML` với dữ liệu người dùng).
- Huỷ order / hoàn tiền phải ghi log (ai, lúc nào, lý do).
