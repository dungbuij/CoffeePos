// Điều kiện lọc theo kỳ (ngày giờ Việt Nam) + kênh + thu ngân, dùng chung cho danh sách đơn và báo cáo.
export interface PeriodFilter {
  from: string; // YYYY-MM-DD, đã validate
  to: string;
  channel?: string;
  cashierId?: number;
}

export function periodWhere(f: PeriodFilter, alias = "o", startIndex = 0) {
  const params: unknown[] = [];
  const p = (v: unknown) => {
    params.push(v);
    return `$${startIndex + params.length}`;
  };
  const where = [
    `${alias}.created_at >= (${p(f.from)}::date)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'`,
    `${alias}.created_at < (${p(f.to)}::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh'`,
  ];
  if (f.channel) where.push(`${alias}.channel = ${p(f.channel)}`);
  if (f.cashierId) where.push(`${alias}.cashier_id = ${p(f.cashierId)}`);
  return { where, params };
}

/** Kỳ liền trước có cùng số ngày, để so sánh ▲▼. */
export function previousPeriod(from: string, to: string): { from: string; to: string } {
  const day = 86_400_000;
  const f = Date.parse(`${from}T00:00:00Z`);
  const t = Date.parse(`${to}T00:00:00Z`);
  const len = Math.round((t - f) / day) + 1;
  const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
  return { from: iso(f - len * day), to: iso(f - day) };
}
