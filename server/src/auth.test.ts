// Kiểm tra phân quyền ở tầng HTTP — không cần DB vì authenticate/authorize chạy trước khi truy vấn.
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-1234";
process.env.DATABASE_URL = "postgresql://khong-dung@127.0.0.1:1/test";

import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import jwt from "jsonwebtoken";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.js";
import { signToken, type Role } from "./auth.js";

// Thay bảng revoked_tokens bằng Set trong bộ nhớ để test không cần DB.
const sessions = vi.hoisted(() => ({ revoked: new Set<string>(), failLookup: false }));
vi.mock("./services/sessions.js", () => ({
  isRevoked: async (jti: string) => {
    if (sessions.failLookup) throw new Error("DB down");
    return sessions.revoked.has(jti);
  },
  revokeToken: async (jti: string) => {
    sessions.revoked.add(jti);
  },
}));
beforeEach(() => {
  sessions.revoked.clear();
  sessions.failLookup = false;
});

let server: Server;
let base: string;

beforeAll(async () => {
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise((r) => server.close(r)));

const tokenFor = (role: Role) => signToken({ id: 1, username: "u", fullName: "U", role });

async function call(method: string, path: string, role?: Role, body?: unknown) {
  const res = await fetch(base + path, {
    method,
    headers: { "content-type": "application/json", ...(role ? { authorization: `Bearer ${tokenFor(role)}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: (await res.json()) as { error: { code: string } | null } };
}

const order = { counterNo: 1, items: [{ productId: 1, size: "M", qty: 1 }] };

describe("phân quyền API", () => {
  it("POST /api/orders khi chưa đăng nhập → 401 (lỗi số 1 cũ)", async () => {
    const r = await call("POST", "/api/orders", undefined, order);
    expect(r.status).toBe(401);
    expect(r.json.error?.code).toBe("UNAUTHENTICATED");
  });

  it("token giả mạo → 401", async () => {
    const res = await fetch(base + "/api/orders", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer abc.def.ghi" },
      body: JSON.stringify(order),
    });
    expect(res.status).toBe(401);
  });

  it("pha chế không được tạo đơn → 403", async () => {
    expect((await call("POST", "/api/orders", "barista", order)).status).toBe(403);
  });

  it("thu ngân gửi qty âm → 400 trước khi chạm DB (lỗi số 2 cũ)", async () => {
    const r = await call("POST", "/api/orders", "cashier", { counterNo: 1, items: [{ productId: 1, size: "M", qty: -2 }] });
    expect(r.status).toBe(400);
    expect(r.json.error?.code).toBe("VALIDATION_ERROR");
  });

  it("thu ngân không được sửa giá → 403", async () => {
    expect((await call("PATCH", "/api/products/1", "cashier", { basePrice: 1000 })).status).toBe(403);
  });

  it("quản lý không được sửa giá → 403", async () => {
    expect((await call("PATCH", "/api/products/1", "manager", { basePrice: 1000 })).status).toBe(403);
  });

  it("thu ngân không xem được báo cáo doanh thu → 403", async () => {
    expect((await call("GET", "/api/reports/summary?from=2026-12-01&to=2026-12-01", "cashier")).status).toBe(403);
  });

  it("thu ngân không vào được màn quầy pha → 403", async () => {
    expect((await call("GET", "/api/bar/orders", "cashier")).status).toBe(403);
  });
});

describe("đăng xuất thu hồi token (BUG-001)", () => {
  const me = (token: string) => fetch(base + "/api/auth/me", { headers: { authorization: `Bearer ${token}` } });
  const logout = (headers: Record<string, string> = {}) => fetch(base + "/api/auth/logout", { method: "POST", headers });

  it("token đã đăng xuất không dùng lại được, kể cả gửi dạng Bearer", async () => {
    const token = tokenFor("cashier");
    expect((await me(token)).status).toBe(200);
    expect((await logout({ cookie: `cp_token=${token}` })).status).toBe(200);
    expect((await me(token)).status).toBe(401);
  });

  it("đăng xuất chỉ thu hồi phiên đó, phiên ở quầy khác vẫn dùng được", async () => {
    const quay1 = tokenFor("cashier");
    const quay2 = tokenFor("cashier");
    await logout({ authorization: `Bearer ${quay1}` });
    expect((await me(quay1)).status).toBe(401);
    expect((await me(quay2)).status).toBe(200);
  });

  it("token cũ không có jti (cấp trước bản sửa) bị từ chối", async () => {
    const legacy = jwt.sign({ id: 1, username: "u", fullName: "U", role: "cashier" }, process.env.JWT_SECRET!, { expiresIn: 60 });
    expect((await me(legacy)).status).toBe(401);
  });

  it("đăng xuất khi không có hoặc có token hỏng vẫn trả 200", async () => {
    expect((await logout()).status).toBe(200);
    expect((await logout({ authorization: "Bearer abc.def.ghi" })).status).toBe(200);
    expect(sessions.revoked.size).toBe(0);
  });

  it("không kiểm tra được danh sách thu hồi thì từ chối, không cho qua", async () => {
    sessions.failLookup = true;
    expect((await me(tokenFor("cashier"))).status).toBe(500);
  });
});
