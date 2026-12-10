// Đọc cấu hình từ biến môi trường (hoặc file server/.env nếu có).
try {
  process.loadEnvFile();
} catch {
  // Không có file .env: dùng biến môi trường của hệ thống.
}

export interface AppConfig {
  port: number;
  /** undefined = mọi interface (dev). Trên VPS đặt 127.0.0.1 để API chỉ nhận request từ web/nginx. */
  host: string | undefined;
  databaseUrl: string;
  jwtSecret: string;
  isProduction: boolean;
  /** Cookie chỉ gửi qua HTTPS. Mặc định bật khi production; tắt được khi chạy HTTP tạm thời (chưa có domain). */
  cookieSecure: boolean;
}

let cached: AppConfig | undefined;

export function getConfig(): AppConfig {
  if (cached) return cached;
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const jwtSecret = process.env.JWT_SECRET ?? "";
  if (!databaseUrl) throw new Error("Thiếu biến môi trường DATABASE_URL");
  if (jwtSecret.length < 32) throw new Error("JWT_SECRET phải dài ít nhất 32 ký tự");
  const isProduction = process.env.NODE_ENV === "production";
  const cookieSecureEnv = process.env.COOKIE_SECURE;
  cached = {
    port: Number(process.env.PORT ?? 4100),
    host: process.env.HOST || undefined,
    databaseUrl,
    jwtSecret,
    isProduction,
    cookieSecure: cookieSecureEnv === undefined ? isProduction : cookieSecureEnv === "true",
  };
  return cached;
}
