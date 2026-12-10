# UI guidelines

## Màu (gợi ý, chỉnh theo thương hiệu)
| Token | Giá trị | Dùng cho |
|---|---|---|
| `--color-primary` | `#6F4E37` | Nút chính, nhấn mạnh (nâu cà phê) |
| `--color-secondary` | `#C8A27A` | Viền, nền phụ |
| `--color-bg` | `#FAF7F2` | Nền |
| `--color-text` | `#2B2118` | Chữ |
| `--color-success` | `#2E7D32` | Thanh toán thành công |
| `--color-danger` | `#C62828` | Xoá, huỷ |

## Typography
- Font: Inter / Be Vietnam Pro (hỗ trợ tiếng Việt tốt).
- Cỡ chữ: body 16px, giá tiền 18–20px đậm, tổng tiền 28px+.

## Spacing & kích thước
- Thang spacing: 4, 8, 12, 16, 24, 32px.
- Nút chạm tối thiểu 44×44px; khoảng cách giữa các nút ≥ 8px.

## Bố cục màn hình POS
```
┌──────────────────────────────┬──────────────┐
│ Danh mục (tab ngang)         │  ORDER       │
├──────────────────────────────┤  - món 1     │
│ Lưới món (card có ảnh, giá)  │  - món 2     │
│                              │  Tạm tính    │
│                              │  [THANH TOÁN]│
└──────────────────────────────┴──────────────┘
```
