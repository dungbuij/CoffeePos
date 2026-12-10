import type { Product, Size, Surcharges } from "@/types";

export const MAX_QTY_PER_PRODUCT = 50;
export const DEFAULT_SIZE: Size = "M";

export interface CartLine {
  key: string; // `${productId}-${size}` — mỗi món + size là một dòng
  productId: number;
  name: string;
  basePrice: number;
  hasSizes: boolean;
  size: Size;
  qtyText: string; // giữ nguyên chữ người dùng gõ để báo lỗi thay vì tự sửa
}

const keyOf = (productId: number, size: Size) => `${productId}-${size}`;

// Giả định (README): nhóm Bánh không chọn size, luôn bán theo giá gốc.
export const productHasSizes = (p: Pick<Product, "categoryName">) => p.categoryName !== "Bánh";

/** Số nguyên 1–50, ngược lại null. */
export function parseQty(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const n = Number(text);
  return n >= 1 && n <= MAX_QTY_PER_PRODUCT ? n : null;
}

/** Tổng số ly của một món (gộp mọi size) — luật tối đa 50 ly/món/đơn. */
export function productQty(lines: CartLine[], productId: number): number {
  return lines.filter((l) => l.productId === productId).reduce((s, l) => s + (parseQty(l.qtyText) ?? 0), 0);
}

export function lineError(lines: CartLine[], line: CartLine): string | null {
  if (parseQty(line.qtyText) === null) return `Số lượng phải từ 1 đến ${MAX_QTY_PER_PRODUCT} ly`;
  if (productQty(lines, line.productId) > MAX_QTY_PER_PRODUCT) {
    return `Tối đa ${MAX_QTY_PER_PRODUCT} ly "${line.name}" mỗi đơn (gộp các size)`;
  }
  return null;
}

export const unitPrice = (line: Pick<CartLine, "basePrice" | "size">, surcharges: Surcharges) =>
  line.basePrice + (surcharges[line.size] ?? 0);

export function addProduct(lines: CartLine[], p: Product): CartLine[] {
  const hasSizes = productHasSizes(p);
  const key = keyOf(p.id, DEFAULT_SIZE);
  const existing = lines.find((l) => l.key === key);
  if (existing) {
    if (productQty(lines, p.id) >= MAX_QTY_PER_PRODUCT) return lines;
    const qty = (parseQty(existing.qtyText) ?? 0) + 1;
    return lines.map((l) => (l.key === key ? { ...l, qtyText: String(qty) } : l));
  }
  if (productQty(lines, p.id) >= MAX_QTY_PER_PRODUCT) return lines;
  return [...lines, { key, productId: p.id, name: p.name, basePrice: p.basePrice, hasSizes, size: DEFAULT_SIZE, qtyText: "1" }];
}

export function setQtyText(lines: CartLine[], key: string, qtyText: string): CartLine[] {
  return lines.map((l) => (l.key === key ? { ...l, qtyText } : l));
}

export function stepQty(lines: CartLine[], key: string, delta: 1 | -1): CartLine[] {
  const line = lines.find((l) => l.key === key);
  if (!line) return lines;
  const current = parseQty(line.qtyText) ?? 1;
  const next = current + delta;
  if (next < 1) return lines;
  if (delta > 0 && productQty(lines, line.productId) >= MAX_QTY_PER_PRODUCT) return lines;
  return setQtyText(lines, key, String(Math.min(next, MAX_QTY_PER_PRODUCT)));
}

/** Đổi size; nếu món đã có dòng cùng size thì gộp số lượng. */
export function changeSize(lines: CartLine[], key: string, size: Size): CartLine[] {
  const line = lines.find((l) => l.key === key);
  if (!line || line.size === size) return lines;
  const targetKey = keyOf(line.productId, size);
  const target = lines.find((l) => l.key === targetKey);
  if (target) {
    const merged = (parseQty(target.qtyText) ?? 0) + (parseQty(line.qtyText) ?? 0);
    return lines.filter((l) => l.key !== key).map((l) => (l.key === targetKey ? { ...l, qtyText: String(merged) } : l));
  }
  return lines.map((l) => (l.key === key ? { ...l, key: targetKey, size } : l));
}

export const removeLine = (lines: CartLine[], key: string) => lines.filter((l) => l.key !== key);

/** Tổng tạm tính để hiển thị — tổng chính thức luôn do server tính lại. */
export function cartSummary(lines: CartLine[], surcharges: Surcharges) {
  let total = 0;
  let cups = 0;
  for (const l of lines) {
    const q = parseQty(l.qtyText) ?? 0;
    total += unitPrice(l, surcharges) * q;
    cups += q;
  }
  const hasError = lines.some((l) => lineError(lines, l) !== null);
  return { total, cups, hasError, canPay: lines.length > 0 && !hasError };
}

/** Body gửi POST /api/orders — cố ý KHÔNG gửi giá. */
export function toOrderItems(lines: CartLine[]) {
  return lines.map((l) => ({ productId: l.productId, size: l.size, qty: parseQty(l.qtyText) ?? 0 }));
}
