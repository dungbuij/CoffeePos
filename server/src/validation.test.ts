import { describe, expect, it } from "vitest";
import { createOrderSchema, createProductSchema, updateProductSchema } from "./validation.js";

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
