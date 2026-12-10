import bcrypt from "bcryptjs";
import { Router } from "express";
import {
  AUTH_COOKIE,
  TOKEN_TTL_SECONDS,
  authenticate,
  readToken,
  signToken,
  verifyToken,
  type AuthUser,
  type Role,
} from "../auth.js";
import { getConfig } from "../config.js";
import { query } from "../db.js";
import { ApiError, ok } from "../http.js";
import { revokeToken } from "../services/sessions.js";
import { loginSchema } from "../validation.js";

export const authRouter = Router();

// Hash giả để so sánh khi sai username — thời gian phản hồi giống nhau, không lộ username nào tồn tại.
const DUMMY_HASH = bcrypt.hashSync("khong-phai-mat-khau-that", 10);

authRouter.post("/login", async (req, res) => {
  const { username, password } = loginSchema.parse(req.body);
  const rows = await query<{ id: number; username: string; full_name: string; role: Role; password_hash: string }>(
    "SELECT id, username, full_name, role, password_hash FROM users WHERE username = $1 AND is_active",
    [username],
  );
  const row = rows[0];
  const valid = await bcrypt.compare(password, row?.password_hash ?? DUMMY_HASH);
  if (!row || !valid) throw new ApiError(401, "INVALID_CREDENTIALS", "Sai tên đăng nhập hoặc mật khẩu");

  const user: AuthUser = { id: row.id, username: row.username, fullName: row.full_name, role: row.role };
  res.cookie(AUTH_COOKIE, signToken(user), {
    httpOnly: true,
    sameSite: "lax",
    secure: getConfig().cookieSecure,
    maxAge: TOKEN_TTL_SECONDS * 1000,
    path: "/",
  });
  ok(res, user);
});

// Thu hồi token đang dùng (cookie hoặc Bearer) rồi mới xoá cookie; gọi lại nhiều lần vẫn 200.
authRouter.post("/logout", async (req, res) => {
  const token = readToken(req);
  const verified = token ? verifyToken(token) : null;
  if (verified) await revokeToken(verified.jti, verified.expiresAt);
  res.clearCookie(AUTH_COOKIE, { path: "/" });
  ok(res, { loggedOut: true });
});

authRouter.get("/me", authenticate, (req, res) => ok(res, req.user));
