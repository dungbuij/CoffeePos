# Code style (áp dụng toàn dự án)

- Dùng TypeScript khi có thể; tránh `any`, khai báo type trong `src/types/`.
- Đặt tên: `camelCase` cho biến/hàm, `PascalCase` cho component/type, `UPPER_SNAKE_CASE` cho hằng số.
- Tên file component: `PascalCase.tsx`; file tiện ích: `kebab-case.ts`.
- Hàm ngắn, một nhiệm vụ; tách logic nghiệp vụ khỏi UI (đặt trong `src/services/`).
- Không để `console.log` khi hoàn thành; dùng logger nếu cần.
- Không hard-code chuỗi cấu hình (URL API, key) — dùng biến môi trường.
- Comment giải thích *tại sao*, không giải thích *cái gì*.
