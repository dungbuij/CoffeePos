import { query } from "../db.js";

// JWT không lưu trạng thái: muốn đăng xuất có hiệu lực thật thì phải nhớ token nào đã bị thu hồi,
// ít nhất tới lúc token đó tự hết hạn (BUG-001).

export async function isRevoked(jti: string): Promise<boolean> {
  const rows = await query("SELECT 1 FROM revoked_tokens WHERE jti = $1", [jti]);
  return rows.length > 0;
}

export async function revokeToken(jti: string, expiresAt: Date): Promise<void> {
  await query("INSERT INTO revoked_tokens (jti, expires_at) VALUES ($1, $2) ON CONFLICT (jti) DO NOTHING", [jti, expiresAt]);
  // Dọn luôn token đã hết hạn để bảng không phình ra; token hết hạn đã bị jwt.verify từ chối.
  await query("DELETE FROM revoked_tokens WHERE expires_at < now()");
}
