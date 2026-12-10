import { Router } from "express";
import { ROLES, authenticate, authorize } from "../auth.js";
import { query } from "../db.js";
import { ok } from "../http.js";
import { createOrder, getOrder } from "../services/orders.js";
import { createOrderSchema, idParamSchema, orderListSchema } from "../validation.js";
import { periodWhere } from "./period.js";

export const ordersRouter = Router();
ordersRouter.use(authenticate);

// Sửa 3 lỗi của server.js cũ: có authorize(), qty được validate 1–50, tổng do server tính từ DB.
ordersRouter.post("/", authorize(...ROLES.SELLERS), async (req, res) => {
  const input = createOrderSchema.parse(req.body);
  const id = await createOrder(input, req.user!.id);
  ok(res, await getOrder(id), undefined, 201);
});

ordersRouter.get("/", authorize(...ROLES.MANAGERS), async (req, res) => {
  const f = orderListSchema.parse(req.query);
  const { where, params } = periodWhere(f);
  if (f.q) {
    params.push(`%${f.q}%`);
    where.push(`o.code ILIKE $${params.length}`);
  }
  const whereSql = where.join(" AND ");
  const [{ count }] = await query<{ count: number }>(`SELECT count(*)::int AS count FROM orders o WHERE ${whereSql}`, params);
  const rows = await query(
    `SELECT o.id, o.code, o.created_at AS "createdAt", o.channel, u.full_name AS "cashierName",
            (SELECT sum(qty) FROM order_items i WHERE i.order_id = o.id)::int AS cups,
            o.total, o.bar_status AS "barStatus"
     FROM orders o JOIN users u ON u.id = o.cashier_id
     WHERE ${whereSql}
     ORDER BY o.created_at DESC
     LIMIT ${f.pageSize} OFFSET ${(f.page - 1) * f.pageSize}`,
    params,
  );
  ok(res, rows, { total: count, page: f.page, pageSize: f.pageSize });
});

ordersRouter.get("/:id", authorize(...ROLES.SELLERS), async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  ok(res, await getOrder(id));
});
