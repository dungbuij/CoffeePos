---
name: new-feature
description: Quy trình chuẩn để xây dựng một tính năng mới cho COFFEE POS từ yêu cầu đến code, test và tài liệu. Dùng khi người dùng yêu cầu thêm tính năng mới (vd. "thêm chức năng giảm giá", "làm màn hình báo cáo").
---

# Xây dựng tính năng mới

Làm theo thứ tự, đánh dấu từng bước khi xong:

1. **Hiểu yêu cầu**
   - Đọc `.claude/docs/business-rules.md` liên quan.
   - Nếu yêu cầu mơ hồ về nghiệp vụ (cách tính tiền, quyền ai được làm), hỏi lại người dùng.

2. **Thiết kế**
   - Xác định thay đổi ở: data (`database-schema.md`), API (`api-spec.md`), UI.
   - Liệt kê file sẽ tạo/sửa.

3. **Cài đặt** theo thứ tự: type → service/logic → API → UI.
   - Tuân thủ các file trong `.claude/rules/`.

4. **Kiểm thử**
   - Viết test cho logic chính (có thể giao cho agent `test-writer`).
   - Chạy `npm test` và `npm run lint`.

5. **Tài liệu**
   - Cập nhật các file trong `.claude/docs/` bị ảnh hưởng.

6. **Review**
   - Giao agent `code-reviewer` review thay đổi, sửa các vấn đề nghiêm trọng.

7. **Báo cáo** cho người dùng: đã làm gì, file nào thay đổi, cách kiểm tra.
