import { describe, expect, it } from "vitest";
import { ApiError } from "../http.js";
import { createOrderSchema } from "../validation.js";
import { priceOrder, type ProductPrice } from "./pricing.js";

const products = new Map<number, ProductPrice>([
  [1, { id: 1, name: "Cà phê sữa", basePrice: 29000, isAvailable: true, hasSizes: true }],
  [2, { id: 2, name: "Bạc xỉu", basePrice: 32000, isAvailable: true, hasSizes: true }],
  [3, { id: 3, name: "Trà sen vàng", basePrice: 42000, isAvailable: false, hasSizes: true }],
  [4, { id: 4, name: "Croissant", basePrice: 35000, isAvailable: true, hasSizes: false }],
]);
const surcharges = { S: 0, M: 0, L: 6000 };

function expectApiError(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(ApiError);
    expect((e as ApiError).code).toBe(code);
    return;
  }
  throw new Error(`Không ném lỗi ${code}`);
}

describe("priceOrder — tính tiền theo giá trong DB", () => {
  it("tính tổng đúng theo giá gốc và số lượng", () => {
    const r = priceOrder([{ productId: 1, size: "M", qty: 2 }], products, surcharges);
    expect(r.total).toBe(58000);
    expect(r.lines[0]).toMatchObject({ unitPrice: 29000, lineTotal: 58000 });
  });

  it("size L cộng thêm 6.000đ vào giá", () => {
    const r = priceOrder([{ productId: 2, size: "L", qty: 1 }], products, surcharges);
    expect(r.lines[0]!.unitPrice).toBe(38000);
    expect(r.total).toBe(38000);
  });

  it("size S và M giữ giá gốc", () => {
    const r = priceOrder(
      [
        { productId: 1, size: "S", qty: 1 },
        { productId: 2, size: "M", qty: 1 },
      ],
      products,
      surcharges,
    );
    expect(r.total).toBe(29000 + 32000);
  });

  it("đơn nhiều dòng: tổng = tổng các dòng", () => {
    const r = priceOrder(
      [
        { productId: 1, size: "M", qty: 2 },
        { productId: 2, size: "L", qty: 1 },
      ],
      products,
      surcharges,
    );
    expect(r.total).toBe(58000 + 38000);
    expect(r.total).toBe(r.lines.reduce((s, l) => s + l.lineTotal, 0));
  });

  it("sửa giá trong DB thì tổng đổi theo, không cần sửa code", () => {
    const repriced = new Map(products);
    repriced.set(1, { ...products.get(1)!, basePrice: 31000 });
    expect(priceOrder([{ productId: 1, size: "M", qty: 2 }], repriced, surcharges).total).toBe(62000);
  });

  it("đổi phụ thu size L trong DB thì giá L đổi theo", () => {
    expect(priceOrder([{ productId: 1, size: "L", qty: 1 }], products, { ...surcharges, L: 8000 }).total).toBe(37000);
  });

  it("từ chối đơn rỗng", () => expectApiError(() => priceOrder([], products, surcharges), "EMPTY_ORDER"));

  it("từ chối món không tồn tại", () =>
    expectApiError(() => priceOrder([{ productId: 99, size: "M", qty: 1 }], products, surcharges), "UNKNOWN_PRODUCT"));

  it("từ chối món hết hàng", () =>
    expectApiError(() => priceOrder([{ productId: 3, size: "M", qty: 1 }], products, surcharges), "SOLD_OUT"));

  it("từ chối qty âm ngay cả khi lọt qua validate (lỗi số 2 cũ)", () =>
    expectApiError(() => priceOrder([{ productId: 1, size: "M", qty: -2 }], products, surcharges), "INVALID_QTY"));

  it("cho phép đúng 50 ly một món, gộp nhiều size", () => {
    const r = priceOrder(
      [
        { productId: 1, size: "M", qty: 30 },
        { productId: 1, size: "L", qty: 20 },
      ],
      products,
      surcharges,
    );
    expect(r.lines).toHaveLength(2);
  });

  // BUG-002: client gửi size L cho bánh từng bị cộng 6.000đ (41.000đ thay vì 35.000đ).
  it.each(["S", "M", "L"] as const)("bánh (không có size) gửi size %s vẫn tính giá gốc và ghi nhận size M", (size) => {
    const r = priceOrder([{ productId: 4, size, qty: 2 }], products, surcharges);
    expect(r.lines[0]).toMatchObject({ size: "M", unitPrice: 35000, lineTotal: 70000 });
    expect(r.total).toBe(70000);
  });

  it("bánh vẫn tính chung giới hạn 50 cái khi client gửi nhiều size", () =>
    expectApiError(
      () =>
        priceOrder(
          [
            { productId: 4, size: "M", qty: 30 },
            { productId: 4, size: "L", qty: 21 },
          ],
          products,
          surcharges,
        ),
      "QTY_LIMIT",
    ));

  it("từ chối 51 ly một món khi gộp nhiều size", () =>
    expectApiError(
      () =>
        priceOrder(
          [
            { productId: 1, size: "M", qty: 30 },
            { productId: 1, size: "L", qty: 21 },
          ],
          products,
          surcharges,
        ),
      "QTY_LIMIT",
    ));
});

describe("createOrderSchema — validate body POST /api/orders", () => {
  const valid = { counterNo: 1, items: [{ productId: 1, size: "M", qty: 1 }] };

  it("chấp nhận đơn hợp lệ, kênh mặc định tại quầy", () => {
    expect(createOrderSchema.parse(valid).channel).toBe("counter");
  });

  it.each([0, -2, 51, 1.5, "2"])("từ chối qty = %s", (qty) => {
    expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: 1, size: "M", qty }] }).success).toBe(false);
  });

  it.each([1, 50])("chấp nhận qty biên = %s", (qty) => {
    expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: 1, size: "M", qty }] }).success).toBe(true);
  });

  it("từ chối đơn không có món", () => {
    expect(createOrderSchema.safeParse({ ...valid, items: [] }).success).toBe(false);
  });

  it("từ chối size lạ", () => {
    expect(createOrderSchema.safeParse({ ...valid, items: [{ productId: 1, size: "XL", qty: 1 }] }).success).toBe(false);
  });

  it("bỏ qua price/total trình duyệt gửi lên (lỗi số 3 cũ)", () => {
    const parsed = createOrderSchema.parse({
      ...valid,
      total: 1000,
      items: [{ productId: 1, size: "M", qty: 1, price: 1 }],
    });
    expect(parsed).not.toHaveProperty("total");
    expect(parsed.items[0]).not.toHaveProperty("price");
  });
});
