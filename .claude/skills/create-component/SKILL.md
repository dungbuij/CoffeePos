---
name: create-component
description: Tạo UI component mới theo chuẩn dự án (file, props type, style, test). Dùng khi cần tạo component như MenuItemCard, OrderSummary, PaymentDialog.
---

# Tạo component

Tham số: tên component (PascalCase) và mô tả chức năng.

1. Kiểm tra `src/components/` xem đã có component tương tự chưa — ưu tiên tái sử dụng/mở rộng.
2. Tạo file theo mẫu `template.tsx` trong thư mục skill này tại `src/components/<Ten>/<Ten>.tsx`.
3. Định nghĩa `Props` rõ ràng; giá trị tiền dùng `number` (VND) và hiển thị qua `formatVND()`.
4. Xử lý các trạng thái: mặc định, disabled, loading (nếu có), rỗng.
5. Tuân thủ `.claude/rules/frontend.md` và `.claude/docs/ui-guidelines.md`.
6. Tạo test `<Ten>.test.tsx` kiểm tra render và tương tác chính.
