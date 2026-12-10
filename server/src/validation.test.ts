import { describe, expect, it } from "vitest";
import { createOrderSchema, createProductSchema, orderListSchema, reportFilterSchema, updateProductSchema } from "./validation.js";

// BUG-003: lịch sử đơn từng nhận from > to (trả 200, 0 đơn) trong khi báo cáo trả 400.
describe.each([
  ["orderListSchema", orderListSchema],
  ["reportFilterSchema", reportFilterSchema],
])("%s — khoảng ngày", (_name, schema) => {
  it("từ chối ngày bắt đầu sau ngày kết thúc", () => {
    const r = schema.safeParse({ from: "2026-12-10", to: "2026-12-01" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["from"]);
  });

  it("chấp nhận khoảng một ngày (from = to)", () => {
    expect(schema.safeParse({ from: "2026-12-10", to: "2026-12-10" }).success).toBe(true);
  });
});

describe("productSchemas", () => {
  it("món mới mặc định đang bán", () => {
    expect(createProductSchema.parse({ name: "Trà đào", categoryId: 2, basePrice: 35000 }).isAvailable).toBe(true);
  });

  it("PATCH chỉ đổi giá không tự mở bán lại món đang hết hàng", () => {
    expect(updateProductSchema.parse({ basePrice: 33000 })).toEqual({ basePrice: 33000 });
  });

  it("PATCH rỗng bị từ chối", () => {
    expect(updateProductSchema.safeParse({}).success).toBe(false);
  });
});

describe("createOrderSchema", () => {
  it("bỏ qua price/total client gửi lên", () => {
    const parsed = createOrderSchema.parse({
      counterNo: 1,
      total: 1,
      items: [{ productId: 1, size: "M", qty: 2, price: 1 }],
    });
    expect(parsed).toEqual({ channel: "counter", counterNo: 1, items: [{ productId: 1, size: "M", qty: 2 }] });
  });
});
