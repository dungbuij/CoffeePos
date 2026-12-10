import { Router } from "express";
import { ROLES, authenticate, authorize } from "../auth.js";
import { query } from "../db.js";
import { ok } from "../http.js";
import { reportFilterSchema } from "../validation.js";
import { periodWhere, previousPeriod, type PeriodFilter } from "./period.js";

export const reportsRouter = Router();
reportsRouter.use(authenticate, authorize(...ROLES.MANAGERS));

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6); // 6h → 21h

async function kpis(f: PeriodFilter) {
  const { where, params } = periodWhere(f);
  const [row] = await query<{ orders: number; revenue: number; cups: number; cups_l: number }>(
    `SELECT count(DISTINCT o.id)::int AS orders,
            COALESCE((SELECT sum(total) FROM orders o WHERE ${where.join(" AND ")}), 0)::int AS revenue,
            COALESCE(sum(i.qty), 0)::int AS cups,
            COALESCE(sum(i.qty) FILTER (WHERE i.size = 'L'), 0)::int AS cups_l
     FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE ${where.join(" AND ")}`,
    params,
  );
  return {
    orders: row!.orders,
    revenue: row!.revenue,
    avgOrder: row!.orders ? Math.round(row!.revenue / row!.orders) : 0,
    cups: row!.cups,
    sizeLPct: row!.cups ? Math.round((100 * row!.cups_l) / row!.cups) : 0,
  };
}

reportsRouter.get("/summary", async (req, res) => {
  const f = reportFilterSchema.parse(req.query);
  const prev = { ...f, ...previousPeriod(f.from, f.to) };
  const { where, params } = periodWhere(f);
  const w = where.join(" AND ");

  const [current, previous, byHourRows, byChannel, topProducts] = await Promise.all([
    kpis(f),
    kpis(prev),
    query<{ hour: number; orders: number; revenue: number }>(
      `SELECT extract(hour FROM o.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::int AS hour,
              count(*)::int AS orders, sum(o.total)::int AS revenue
       FROM orders o WHERE ${w} GROUP BY 1`,
      params,
    ),
    query(
      `SELECT o.channel, count(*)::int AS orders, sum(o.total)::int AS revenue
       FROM orders o WHERE ${w} GROUP BY 1 ORDER BY revenue DESC`,
      params,
    ),
    query(
      `SELECT i.product_name AS "productName", sum(i.qty)::int AS cups
       FROM order_items i JOIN orders o ON o.id = i.order_id
       WHERE ${w} GROUP BY 1 ORDER BY cups DESC, 1 LIMIT 5`,
      params,
    ),
  ]);

  const hourMap = new Map(byHourRows.map((r) => [r.hour, r]));
  const byHour = HOURS.map((h) => ({ hour: h, orders: hourMap.get(h)?.orders ?? 0, revenue: hourMap.get(h)?.revenue ?? 0 }));

  ok(res, { current, previous, byHour, byChannel, topProducts }, { period: { from: f.from, to: f.to }, previousPeriod: prev });
});

reportsRouter.get("/cashiers", async (_req, res) => {
  ok(res, await query(`SELECT id, full_name AS "fullName" FROM users WHERE role IN ('cashier','manager','admin') ORDER BY full_name`));
});
