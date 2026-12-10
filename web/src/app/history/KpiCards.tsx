import { Card } from "@/components/ui";
import { formatNumber, formatVND } from "@/lib/format";
import type { Kpis } from "@/types";
import { deltaPct } from "./filters";

function Delta({ current, previous }: { current: number; previous: number }) {
  const pct = deltaPct(current, previous);
  if (pct === null) return <span className="text-xs text-muted">Kỳ trước chưa có dữ liệu</span>;
  const up = pct >= 0;
  return (
    <span className={`text-xs font-semibold ${up ? "text-ok" : "text-danger"}`}>
      {up ? "▲" : "▼"} {Math.abs(pct)}% so với kỳ trước
    </span>
  );
}

export function KpiCards({ current, previous }: { current: Kpis; previous: Kpis }) {
  const cards = [
    { label: "Doanh thu", value: formatVND(current.revenue), sub: <Delta current={current.revenue} previous={previous.revenue} /> },
    { label: "Số đơn", value: formatNumber(current.orders), sub: <Delta current={current.orders} previous={previous.orders} /> },
    { label: "Giá trị TB / đơn", value: formatVND(current.avgOrder), sub: <Delta current={current.avgOrder} previous={previous.avgOrder} /> },
    {
      label: "Số ly đã bán",
      value: formatNumber(current.cups),
      sub: <span className="text-xs text-muted">Size L chiếm {current.sizeLPct}%</span>,
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {cards.map((c) => (
        <Card key={c.label} className="px-5 py-3">
          <p className="text-sm text-muted">{c.label}</p>
          <p className="tabular mt-1 text-2xl font-bold text-coffee">{c.value}</p>
          <div className="mt-1">{c.sub}</div>
        </Card>
      ))}
    </div>
  );
}
