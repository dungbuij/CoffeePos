import { describe, expect, it } from "vitest";
import { buildOpenApiDocument } from "./openapi.js";

describe("openapi", () => {
  const doc = buildOpenApiDocument();

  it("mô tả đủ các endpoint của server", () => {
    const ops = Object.entries(doc.paths).flatMap(([path, methods]) => Object.keys(methods).map((m) => `${m.toUpperCase()} ${path}`));
    expect(ops).toHaveLength(16);
    expect(ops).toContain("POST /api/orders");
    expect(ops).toContain("PATCH /api/bar/orders/{id}");
  });

  it("body tạo đơn sinh từ zod: không có trường price, qty giới hạn 1–50", () => {
    const schema = doc.paths["/api/orders"].post.requestBody!.content["application/json"].schema as {
      properties: { items: { items: { properties: Record<string, { minimum?: number; maximum?: number }> } } };
    };
    const item = schema.properties.items.items.properties;
    expect(item).not.toHaveProperty("price");
    expect(item.qty).toMatchObject({ minimum: 1, maximum: 50 });
  });

  it("endpoint công khai không yêu cầu xác thực", () => {
    expect(doc.paths["/api/auth/login"].post.security).toEqual([]);
    expect(doc.paths["/api/orders"].post).not.toHaveProperty("security");
  });
});
