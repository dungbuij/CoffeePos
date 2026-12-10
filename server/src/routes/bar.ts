import { Router } from "express";
import { ROLES, authenticate, authorize } from "../auth.js";
import { query } from "../db.js";
import { ApiError, ok } from "../http.js";
import { barStatusSchema, idParamSchema } from "../validation.js";

export const barRouter = Router();
barRouter.use(authenticate, authorize(...ROLES.BAR));

const ORDER_WITH_ITEMS = `
  SELECT o.id, o.code, o.channel, o.created_at AS "createdAt", o.bar_done_at AS "barDoneAt",
         json_agg(json_build_object('productName', i.product_name, 'size', i.size, 'qty', i.qty) ORDER BY i.id) AS items
  FROM orders o JOIN order_items i ON i.order_id = o.id`;

barRouter.get("/orders", async (_req, res) => {
  const [pending, done] = await Promise.all([
    query(`${ORDER_WITH_ITEMS} WHERE o.bar_status = 'pending' GROUP BY o.id ORDER BY o.created_at`),
    query(
      `${ORDER_WITH_ITEMS} WHERE o.bar_status = 'done' AND o.bar_done_at > now() - interval '2 hours'
       GROUP BY o.id ORDER BY o.bar_done_at DESC LIMIT 10`,
    ),
  ]);
  ok(res, { pending, done }, { serverTime: new Date().toISOString() });
});

// status = done: đánh dấu đã pha xong; status = pending: hoàn tác khi bấm nhầm.
barRouter.patch("/orders/:id", async (req, res) => {
  const { id } = idParamSchema.parse(req.params);
  const { status } = barStatusSchema.parse(req.body);
  const rows = await query(
    `UPDATE orders SET bar_status = $1::bar_status, bar_done_at = CASE WHEN $1::bar_status = 'done' THEN now() ELSE NULL END
     WHERE id = $2 RETURNING id, bar_status AS "barStatus", bar_done_at AS "barDoneAt"`,
    [status, id],
  );
  if (!rows[0]) throw new ApiError(404, "NOT_FOUND", "Không tìm thấy đơn");
  ok(res, rows[0]);
});
