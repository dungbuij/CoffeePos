-- BUG-001: token cũ vẫn dùng được sau khi đăng xuất (JWT không lưu trạng thái).
-- Lưu jti của token đã đăng xuất tới lúc token hết hạn; server từ chối token có jti nằm trong bảng.
-- Chạy được nhiều lần. Áp dụng: psql -h 127.0.0.1 -U coffeepos_app -d <db> -f db/migrations/001_revoked_tokens.sql
CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti        UUID PRIMARY KEY,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens (expires_at);
