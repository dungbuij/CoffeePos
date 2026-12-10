import { Card } from "@/components/ui";
import { CHANNEL_LABEL, formatVND } from "@/lib/format";
import type { ReportSummary } from "@/types";

const PEAK_HOURS = new Set([7, 8]);
const CHANNEL_COLOR = { counter: "bg-coffee", grabfood: "bg-ok", shopeefood: "bg-shopee" } as const;

export function HourChart({ data }: { data: ReportSummary["byHour"] }) {
  const max = Math.max(1, ...data.map((d) => d.revenue));
  const peak = data.filter((d) => PEAK_HOURS.has(d.hour)).reduce((s, d) => s + d.revenue, 0);
  const total = data.reduce((s, d) => s + d.revenue, 0);
  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between">
        <h3 className="font-semibold">Doanh thu theo giờ</h3>
        <span className="text-xs text-coffee">
          Cao điểm 7h–9h: <b>{formatVND(peak)}</b>
          {total > 0 && ` (${Math.round((peak / total) * 100)}%)`}
        </span>
      </div>
      <div className="mt-4 flex h-44 items-end gap-1.5 border-b border-[#bcaaa4]" role="img" aria-label="Biểu đồ doanh thu theo giờ">
        {data.map((d) => (
          <div key={d.hour} className="group relative flex h-full flex-1 flex-col justify-end">
            <div
              title={`${d.hour}h: ${formatVND(d.revenue)} · ${d.orders} đơn`}
              className={`w-full rounded-t ${PEAK_HOURS.has(d.hour) ? "bg-coffee" : "bg-latte"} group-hover:brightness-90`}
              style={{ height: `${(d.revenue / max) * 100}%` }}
            />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-[10px] text-white group-hover:block">
              {formatVND(d.revenue)} · {d.orders} đơn
            </span>
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5">
        {data.map((d) => (
          <span key={d.hour} className="flex-1 text-center text-[10px] text-muted">
            {d.hour}h
          </span>
        ))}
      </div>
    </Card>
  );
}

export function ChannelChart({ data }: { data: ReportSummary["byChannel"] }) {
  const total = data.reduce((s, d) => s + d.revenue, 0);
  return (
    <Card className="p-4">
      <h3 className="font-semibold">Doanh thu theo kênh</h3>
      {data.length === 0 && <p className="mt-4 text-sm text-muted">Chưa có đơn.</p>}
      <ul className="mt-4 space-y-4">
        {data.map((d) => {
          const pct = total ? Math.round((d.revenue / total) * 100) : 0;
          return (
            <li key={d.channel}>
              <div className="flex justify-between text-xs">
                <span>
                  <b>{CHANNEL_LABEL[d.channel]}</b> ({d.orders} đơn)
                </span>
                <span className="tabular">
                  {formatVND(d.revenue)} · {pct}%
                </span>
              </div>
              <div className="mt-1.5 h-3 rounded-full bg-foam">
                <div className={`h-3 rounded-full ${CHANNEL_COLOR[d.channel]}`} style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export function TopProducts({ data }: { data: ReportSummary["topProducts"] }) {
  const max = Math.max(1, ...data.map((d) => d.cups));
  return (
    <Card className="p-4">
      <h3 className="font-semibold">Top món bán chạy</h3>
      {data.length === 0 && <p className="mt-4 text-sm text-muted">Chưa có đơn.</p>}
      <ol className="mt-4 space-y-2.5">
        {data.map((d, i) => (
          <li key={d.productName} className="flex items-center gap-2 text-xs">
            <span className="w-28 truncate">
              {i + 1}. {d.productName}
            </span>
            <div className="h-3 flex-1 rounded-full bg-foam">
              <div className="h-3 rounded-full bg-latte" style={{ width: `${(d.cups / max) * 100}%` }} />
            </div>
            <b className="tabular w-12 text-right">{d.cups} ly</b>
          </li>
        ))}
      </ol>
    </Card>
  );
}
