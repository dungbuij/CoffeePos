// Kiểm tra phân quyền ở tầng HTTP — không cần DB vì authenticate/authorize chạy trước khi truy vấn.
process.env.JWT_SECRET = "test-secret-test-secret-test-secret-1234";
process.env.DATABASE_URL = "postgresql://khong-dung@127.0.0.1:1/test";

import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { signToken, type Role } from "./auth.js";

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
