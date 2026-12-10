import type { PoolClient } from "pg";
import { query, withTransaction } from "../db.js";
import { ApiError } from "../http.js";
import type { CreateOrderInput } from "../validation.js";
import { NO_SIZE_CATEGORIES, priceOrder, type ProductPrice, type Size } from "./pricing.js";

const VN_TZ = "Asia/Ho_Chi_Minh";

async function loadPricing(client: PoolClient, productIds: number[]) {
  const products = await client.query<{ id: number; name: string; base_price: number; is_available: boolean; has_sizes: boolean }>(
    `SELECT p.id, p.name, p.base_price, p.is_available, c.name <> ALL($2::text[]) AS has_sizes
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE p.id = ANY($1::int[])`,
    [productIds, NO_SIZE_CATEGORIES],
  );
  const surchargeRows = await client.query<{ size: Size; surcharge: number }>("SELECT size, surcharge FROM size_surcharges");
  const surcharges = { S: 0, M: 0, L: 0 } as Record<Size, number>;
  for (const r of surchargeRows.rows) surcharges[r.size] = r.surcharge;
  const map = new Map<number, ProductPrice>(
    products.rows.map((p) => [
      p.id,
      { id: p.id, name: p.name, basePrice: p.base_price, isAvailable: p.is_available, hasSizes: p.has_sizes },
    ]),
  );
  return { map, surcharges };
}

// Mã CP-YYYYMMDD-NNNN đánh số theo ngày giờ Việt Nam; khoá theo ngày để 2 quầy không trùng số.
async function nextOrderCode(client: PoolClient): Promise<string> {
  const { rows } = await client.query<{ day: string }>(`SELECT to_char(now() AT TIME ZONE '${VN_TZ}', 'YYYYMMDD') AS day`);
  const day = rows[0]!.day;
  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`order_code_${day}`]);
  const seq = await client.query<{ next: number }>(
    "SELECT COALESCE(MAX(substring(code FROM 13 FOR 4)::int), 0) + 1 AS next FROM orders WHERE code LIKE $1",
    [`CP-${day}-%`],
  );
  return `CP-${day}-${String(seq.rows[0]!.next).padStart(4, "0")}`;
}

export async function createOrder(input: CreateOrderInput, cashierId: number) {
  return withTransaction(async (client) => {
    const { map, surcharges } = await loadPricing(client, [...new Set(input.items.map((i) => i.productId))]);
    const { lines, total } = priceOrder(input.items, map, surcharges);
    const code = await nextOrderCode(client);

    const order = await client.query<{ id: number }>(
      `INSERT INTO orders (code, channel, cashier_id, counter_no, total)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [code, input.channel, cashierId, input.counterNo, total],
    );
    const orderId = order.rows[0]!.id;
    for (const l of lines) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, size, qty, unit_price, line_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [orderId, l.productId, l.productName, l.size, l.qty, l.unitPrice, l.lineTotal],
      );
    }
    return orderId;
  });
}

export async function getOrder(id: number) {
  const orders = await query<{
    id: number; code: string; channel: string; counter_no: number; total: number;
    bar_status: string; created_at: Date; cashier_name: string;
  }>(
    `SELECT o.id, o.code, o.channel, o.counter_no, o.total, o.bar_status, o.created_at, u.full_name AS cashier_name
     FROM orders o JOIN users u ON u.id = o.cashier_id WHERE o.id = $1`,
    [id],
  );
  const o = orders[0];
  if (!o) throw new ApiError(404, "NOT_FOUND", "Không tìm thấy đơn");
  const items = await query<{ product_name: string; size: Size; qty: number; unit_price: number; line_total: number }>(
    "SELECT product_name, size, qty, unit_price, line_total FROM order_items WHERE order_id = $1 ORDER BY id",
    [id],
  );
  return {
    id: o.id,
    code: o.code,
    channel: o.channel,
    counterNo: o.counter_no,
    total: o.total,
    barStatus: o.bar_status,
    createdAt: o.created_at,
    cashierName: o.cashier_name,
    items: items.map((i) => ({ productName: i.product_name, size: i.size, qty: i.qty, unitPrice: i.unit_price, lineTotal: i.line_total })),
  };
}
