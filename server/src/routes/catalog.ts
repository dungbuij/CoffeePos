import { Router } from "express";
import { ROLES, authenticate, authorize } from "../auth.js";
import { query } from "../db.js";
import { ApiError, ok } from "../http.js";
import { createProductSchema, idParamSchema, updateProductSchema } from "../validation.js";

export const catalogRouter = Router();
catalogRouter.use(authenticate);

const PRODUCT_SELECT = `
  SELECT p.id, p.name, p.base_price AS "basePrice", p.is_available AS "isAvailable", p.image_url AS "imageUrl",
         p.category_id AS "categoryId", c.name AS "categoryName", p.updated_at AS "updatedAt"
  FROM products p JOIN categories c ON c.id = p.category_id`;

catalogRouter.get("/categories", async (_req, res) => {
  ok(res, await query('SELECT id, name, sort_order AS "sortOrder" FROM categories ORDER BY sort_order, name'));
});

catalogRouter.get("/products", async (_req, res) => {
  const [products, surcharges] = await Promise.all([
    query(`${PRODUCT_SELECT} ORDER BY c.sort_order, p.name`),
    query<{ size: string; surcharge: number }>("SELECT size, surcharge FROM size_surcharges ORDER BY size"),
  ]);
  ok(res, products, { surcharges: Object.fromEntries(surcharges.map((s) => [s.size, s.surcharge])) });
});

catalogRouter.get("/products/:id/price-history", authorize(...ROLES.ADMIN), async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  ok(
    res,
    await query(
      `SELECT h.old_price AS "oldPrice", h.new_price AS "newPrice", h.changed_at AS "changedAt", u.full_name AS "changedBy"
       FROM product_price_history h LEFT JOIN users u ON u.id = h.changed_by
       WHERE h.product_id = $1 ORDER BY h.changed_at DESC LIMIT 20`,
      [id],
    ),
  );
});

catalogRouter.post("/products", authorize(...ROLES.ADMIN), async (req, res) => {
  const body = createProductSchema.parse(req.body);
  const rows = await query<{ id: number }>(
    `INSERT INTO products (category_id, name, base_price, is_available, image_url, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [body.categoryId, body.name, body.basePrice, body.isAvailable, body.imageUrl ?? null, req.user!.id],
  ).catch(rethrowUnique);
  const created = await query(`${PRODUCT_SELECT} WHERE p.id = $1`, [rows[0]!.id]);
  ok(res, created[0], undefined, 201);
});

catalogRouter.patch("/products/:id", authorize(...ROLES.ADMIN), async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const body = updateProductSchema.parse(req.body);
  const columns: Record<string, unknown> = {
    category_id: body.categoryId,
    name: body.name,
    base_price: body.basePrice,
    is_available: body.isAvailable,
    image_url: body.imageUrl,
  };
  const sets: string[] = [];
  const params: unknown[] = [];
  for (const [col, val] of Object.entries(columns)) {
    if (val === undefined) continue;
    params.push(val);
    sets.push(`${col} = $${params.length}`);
  }
  // updated_by để trigger ghi đúng người sửa giá vào product_price_history.
  params.push(req.user!.id, id);
  const updated = await query<{ id: number }>(
    `UPDATE products SET ${sets.join(", ")}, updated_by = $${params.length - 1}, updated_at = now()
     WHERE id = $${params.length} RETURNING id`,
    params,
  ).catch(rethrowUnique);
  if (!updated[0]) throw new ApiError(404, "NOT_FOUND", "Không tìm thấy món");
  const row = await query(`${PRODUCT_SELECT} WHERE p.id = $1`, [id]);
  ok(res, row[0]);
});

function rethrowUnique(err: unknown): never {
  if (typeof err === "object" && err && "code" in err && err.code === "23505") {
    throw new ApiError(409, "DUPLICATE", "Tên món đã tồn tại");
  }
  throw err;
}
