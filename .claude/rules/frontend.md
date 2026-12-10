---
paths:
  - "src/**/*.{tsx,jsx,ts,js}"
  - "src/**/*.{css,scss}"
  - "**/*.html"
---

# Quy tắc Frontend

- Component là function component + hooks; props có type rõ ràng.
- Mỗi component một file; component > 200 dòng thì tách nhỏ.
- Giao diện POS dùng trên màn hình cảm ứng: nút bấm tối thiểu 44×44px, chữ ≥ 16px.
- Hiển thị tiền bằng hàm dùng chung `formatVND()` (vd. `45.000 ₫`), không tự format từng chỗ.
- Luôn xử lý 3 trạng thái khi gọi API: loading, error, empty.
- Responsive: ưu tiên tablet ngang (1024px) và desktop.
- Tuân theo [ui-guidelines](../docs/ui-guidelines.md): màu, spacing, font.
- Accessibility: có `alt` cho ảnh, `label` cho input, điều hướng được bằng bàn phím.
