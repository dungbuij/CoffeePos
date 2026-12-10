# Thư mục `.claude`

| Thư mục / file | Vai trò | Khi nào được dùng |
|---|---|---|
| `settings.json` | Quyền (allow/deny) + đăng ký hooks; commit chung cho team | Luôn |
| `settings.local.json` | Cấu hình cá nhân (không commit) | Luôn |
| `hooks/` | Script chạy tự động trước/sau khi Claude dùng tool | Theo sự kiện trong `settings.json` |
| `rules/` | Quy tắc code; file có `paths:` chỉ nạp khi làm việc với file khớp | Tự động |
| `skills/<ten>/SKILL.md` | Quy trình đóng gói; gọi bằng `/ten` hoặc Claude tự chọn | Khi cần |
| `agents/` | Subagent chuyên biệt (review, test, UI) | Khi Claude giao việc |
| `docs/` | Tài liệu dự án (kiến trúc, nghiệp vụ, API, UI) | Claude đọc khi cần |

`CLAUDE.md` ở thư mục gốc là file ngữ cảnh chính, luôn được nạp.

## Hooks hiện có
- `block-dangerous-commands.mjs` — chặn `rm -rf /`, `git push --force`, `DROP TABLE`, đọc `.env`...
- `protect-files.mjs` — không cho sửa `.env`, lock file, `node_modules`, `dist`.
- `format-on-save.mjs` — chạy Prettier sau khi sửa file (nếu đã `npm i -D prettier`).

Yêu cầu: Node.js.
