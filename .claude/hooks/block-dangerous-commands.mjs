// PreToolUse (Bash): chặn các lệnh nguy hiểm trước khi Claude chạy.
// Exit code 2 = chặn, nội dung stderr được gửi lại cho Claude.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const cmd = input?.tool_input?.command ?? "";

const rules = [
  [/\brm\s+-[a-z]*r[a-z]*f?\s+(\/|~|\*|\.\s*$)/i, "Xoá đệ quy thư mục gốc/home/toàn bộ"],
  [/\bgit\s+push\b.*(--force\b|-f\b)/i, "git push --force"],
  [/\bgit\s+reset\s+--hard\b/i, "git reset --hard"],
  [/\bgit\s+clean\s+-[a-z]*f/i, "git clean -f"],
  [/\b(drop\s+(table|database)|truncate\s+table)\b/i, "Xoá bảng/database"],
  [/\bnpm\s+publish\b/i, "npm publish"],
  [/(cat|type|Get-Content)\s+[^|]*\.env\b/i, "Đọc file .env"],
];

for (const [re, label] of rules) {
  if (re.test(cmd)) {
    console.error(`Đã chặn lệnh nguy hiểm (${label}): ${cmd}\nHãy hỏi người dùng trước nếu thật sự cần.`);
    process.exit(2);
  }
}
process.exit(0);
