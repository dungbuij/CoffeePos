// Đọc cấu hình từ biến môi trường (hoặc file server/.env nếu có).
try {
  process.loadEnvFile();
} catch {
  // Không có file .env: dùng biến môi trường của hệ thống.
}

export interface AppConfig {
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  isProduction: boolean;
}

let cached: AppConfig | undefined;

export function getConfig(): AppConfig {
  if (cached) return cached;
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const jwtSecret = process.env.JWT_SECRET ?? "";
  if (!databaseUrl) throw new Error("Thiếu biến môi trường DATABASE_URL");
  if (jwtSecret.length < 32) throw new Error("JWT_SECRET phải dài ít nhất 32 ký tự");
  cached = {
    port: Number(process.env.PORT ?? 4100),
    databaseUrl,
    jwtSecret,
    isProduction: process.env.NODE_ENV === "production",
  };
  return cached;
}
