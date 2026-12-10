# Kiến trúc tổng thể

## Sơ đồ
```
[Trình duyệt / Tablet POS]
        │  HTTP (JSON)
        ▼
[Frontend SPA]  ──►  [Backend API]  ──►  [Database]
                          │
                          └──► [Máy in hoá đơn / Cổng thanh toán] (tuỳ chọn)
```

## Các module chính
| Module | Chức năng |
|---|---|
| Auth | Đăng nhập, phân quyền admin / cashier |
| Menu | Danh mục, món, size, topping, giá |
| Order | Tạo order, thêm/sửa/xoá món, ghi chú, bàn / mang đi |
| Payment | Tiền mặt, chuyển khoản/QR, tính tiền thối |
| Report | Doanh thu theo ngày/tháng, món bán chạy |

## Quyết định kỹ thuật
<!-- Ghi lại các quyết định quan trọng: ngày — quyết định — lý do -->
- (chưa có)
