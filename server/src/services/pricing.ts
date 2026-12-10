import { ApiError } from "../http.js";
import { MAX_QTY_PER_PRODUCT } from "../validation.js";

export type Size = "S" | "M" | "L";

/** Danh mục bán không theo size (khớp web/src/lib/cart.ts). */
export const NO_SIZE_CATEGORIES: readonly string[] = ["Bánh"];
/** Size ghi nhận cho món không có size: luôn giá gốc. */
export const NO_SIZE: Size = "M";

export interface ProductPrice {
  id: number;
  name: string;
  basePrice: number;
  isAvailable: boolean;
  hasSizes: boolean;
}

export interface OrderLineInput {
  productId: number;
  size: Size;
  qty: number;
}

export interface PricedLine {
  productId: number;
  productName: string;
  size: Size;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

/**
 * Tính tiền đơn hoàn toàn từ dữ liệu server (giá món + phụ thu size trong DB).
 * Hàm thuần — không đụng DB — để unit test được mọi luật tính tiền.
 */
export function priceOrder(
  lines: OrderLineInput[],
  products: Map<number, ProductPrice>,
  surcharges: Record<Size, number>,
): { lines: PricedLine[]; total: number } {
  if (lines.length === 0) throw new ApiError(400, "EMPTY_ORDER", "Đơn phải có ít nhất một món");

  const qtyPerProduct = new Map<number, number>();
  const priced = lines.map((line) => {
    const product = products.get(line.productId);
    if (!product) throw new ApiError(400, "UNKNOWN_PRODUCT", `Món #${line.productId} không tồn tại`);
    if (!product.isAvailable) throw new ApiError(409, "SOLD_OUT", `Món "${product.name}" đã hết hàng`);
    if (!Number.isInteger(line.qty) || line.qty < 1) {
      throw new ApiError(400, "INVALID_QTY", `Số lượng "${product.name}" phải là số nguyên từ 1`);
    }

    // Luật "mỗi món 1–50 ly mỗi đơn" tính gộp mọi size của cùng một món.
    const sum = (qtyPerProduct.get(product.id) ?? 0) + line.qty;
    if (sum > MAX_QTY_PER_PRODUCT) {
      throw new ApiError(400, "QTY_LIMIT", `"${product.name}" tối đa ${MAX_QTY_PER_PRODUCT} ly mỗi đơn`);
    }
    qtyPerProduct.set(product.id, sum);

    // Không tin size client gửi cho món không có size, nếu không bánh "size L" sẽ bị cộng phụ thu (BUG-002).
    const size = product.hasSizes ? line.size : NO_SIZE;
    const unitPrice = product.basePrice + surcharges[size];
    return {
      productId: product.id,
      productName: product.name,
      size,
      qty: line.qty,
      unitPrice,
      lineTotal: unitPrice * line.qty,
    };
  });

  return { lines: priced, total: priced.reduce((s, l) => s + l.lineTotal, 0) };
}
