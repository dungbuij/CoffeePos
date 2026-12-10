// PreToolUse (Edit|Write): không cho Claude sửa file nhạy cảm / file sinh tự động.
import { readFileSync } from "node:fs";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const file = (input?.tool_input?.file_path ?? "").replace(/\\/g, "/");

const protectedPatterns = [
  /(^|\/)\.env(\.|$)/,          // .env, .env.local, ...
  /(^|\/)package-lock\.json$/,
  /(^|\/)pnpm-lock\.yaml$/,
  /(^|\/)yarn\.lock$/,
  /(^|\/)\.git\//,
  /(^|\/)node_modules\//,
  /(^|\/)(dist|build)\//,
  /(^|\/)secrets\//,
];

if (protectedPatterns.some((re) => re.test(file))) {
  console.error(`File được bảo vệ, không sửa trực tiếp: ${file}\n(Lock file: dùng npm install; .env: để người dùng tự sửa.)`);
  process.exit(2);
}
process.exit(0);
