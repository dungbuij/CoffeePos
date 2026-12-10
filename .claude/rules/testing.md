---
paths:
  - "tests/**/*"
  - "**/*.test.{ts,tsx,js,jsx}"
  - "**/*.spec.{ts,tsx,js,jsx}"
---

# Quy tắc Test

- Unit test cho mọi hàm tính tiền: tổng, giảm giá, VAT, tiền thối.
- Đặt tên test theo hành vi: `it("tính tổng đúng khi có topping")`.
- Mỗi test độc lập, không phụ thuộc thứ tự chạy; mock API/DB bên ngoài.
- Bug fix phải kèm test tái hiện bug.
- Chạy `npm test` và đảm bảo pass trước khi báo hoàn thành.
