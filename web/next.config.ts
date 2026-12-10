import type { NextConfig } from "next";

// Backend Express (thư mục server/). Proxy /api/* qua cùng origin để cookie đăng nhập httpOnly hoạt động.
const API_URL = process.env.API_URL ?? "http://localhost:4100";

const nextConfig: NextConfig = {
  // Cho phép build bản QA (trỏ API test) song song với bản dev mà không ghi đè .next.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // CI đặt NEXT_OUTPUT=standalone để đóng gói gọn lên VPS (chạy bằng node server.js, không cần npm install).
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
