// PostToolUse (Edit|Write): tự format file vừa sửa bằng Prettier (nếu dự án đã cài).
import { readFileSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const file = input?.tool_input?.file_path;
const root = process.env.CLAUDE_PROJECT_DIR || process.cwd();

const exts = /\.(js|jsx|ts|tsx|mjs|cjs|css|scss|html|json|md|vue)$/i;
const prettierBin = join(root, "node_modules", ".bin", process.platform === "win32" ? "prettier.cmd" : "prettier");

if (!file || !exts.test(file) || !existsSync(prettierBin)) process.exit(0);

spawnSync(prettierBin, ["--write", "--log-level", "warn", file], { stdio: "inherit", shell: process.platform === "win32" });
process.exit(0); // không chặn Claude nếu format lỗi
