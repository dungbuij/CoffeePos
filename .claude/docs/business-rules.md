# Nghiệp vụ POS

> Đây là nguồn sự thật cho mọi logic tính tiền. Cập nhật file này khi nghiệp vụ thay đổi.
> Code tương ứng nằm ở:
> - server: [pricing.ts](../../server/src/services/pricing.ts)
> - DB: [schema.sql](../../db/schema.sql)
> - web: [cart.ts](../../web/src/lib/cart.ts)

## Menu
- Mỗi món thuộc một danh mục: Cà phê, Trà, Đá xay hoặc Bánh.
- Món nước có 3 size: **S** và **M** bán theo giá gốc, **L** = giá gốc + **6.000đ**. Phụ thu nằm trong bảng `size_surcharges`.
- Món thuộc danh mục **Bánh** không có size, luôn bán theo giá gốc và ghi nhận là size M. **Server tự áp dụng** luật này: size client gửi cho bánh bị bỏ qua, nên không bao giờ cộng phụ thu (`NO_SIZE_CATEGORIES` trong `server/src/services/pricing.ts`, khớp `web/src/lib/cart.ts`).
- Kênh bán: `counter` (tại quầy, mặc định), `grabfood`, `shopeefood`.
- Món có trạng thái `available` hoặc `sold_out`. Món hết hàng không được đặt (lỗi `SOLD_OUT`, 409).
- Chỉ **admin** được thêm món và sửa giá. Mỗi lần đổi giá, trigger ghi vào `product_price_history` gồm giá cũ, giá mới, người sửa và thời điểm.

## Đơn hàng
- Chỉ nhân viên đã đăng nhập với vai trò cashier, manager hoặc admin mới tạo được đơn.
- Mỗi đơn có ít nhất 1 món và tối đa 30 dòng.
- `qty` là số nguyên từ 1 đến 50.
- Tổng số lượng của **một món trong một đơn, cộng mọi size**, không được quá 50.
- Giá dòng = (giá gốc trong DB + phụ thu size) × qty. Tổng đơn = tổng các dòng.
- **Server luôn tự tính giá.** Mọi `price`/`total` client gửi lên đều bị bỏ qua. DB kiểm tra lại `total` = tổng các dòng lúc COMMIT.
- Có 2 quầy thu ngân (`counterNo` 1 hoặc 2).
- Sửa món chỉ thay đổi các trường được gửi lên. Ví dụ đổi giá không làm món đang hết hàng mở bán lại.
- Mã đơn có dạng `CP-YYYYMMDD-NNNN`:
  - ngày tính theo giờ VN;
  - số thứ tự bắt đầu lại từ 0001 mỗi ngày;
  - dùng advisory lock để 2 quầy không cấp trùng số.
- Đơn được xem là đã thanh toán ngay khi tạo. Chưa có các luồng nháp, huỷ đơn hay hoàn tiền (ngoài phạm vi bài này).

## Quầy pha chế
- Đơn mới có `bar_status = pending`. Pha chế bấm "Đã pha xong" để chuyển sang `done`, và có thể hoàn tác.
- Màn pha chế hiện đơn đang chờ cùng các đơn đã pha trong 2 giờ gần nhất. Đơn chờ từ 10 phút trở lên được tô nổi bật.

## Báo cáo
- Doanh thu tính trên tất cả đơn trong kỳ. Ngày được tính theo giờ Việt Nam (`Asia/Ho_Chi_Minh`).
- Kỳ so sánh là kỳ liền trước, có cùng số ngày.
- Chỉ manager và admin được xem lịch sử đơn và doanh thu.
