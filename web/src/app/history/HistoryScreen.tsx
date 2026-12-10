"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import { AppShell } from "@/components/AppShell";
import { Button, ErrorBox, Spinner, Toast } from "@/components/ui";
import { errorMessage } from "@/lib/api";
import { CHANNEL_LABEL } from "@/lib/format";
import { MANAGERS } from "@/lib/roles";
import { useAuthRedirect } from "@/lib/session";
import { useApiData } from "@/lib/use-api";
import type { Channel, ReportSummary } from "@/types";
import { ChannelChart, HourChart, TopProducts } from "./Charts";
import { exportOrdersCsv } from "./export-csv";
import { type Filters, PRESETS, matchPreset, presetRange, toQuery } from "./filters";
import { KpiCards } from "./KpiCards";
import { OrdersTable } from "./OrdersTable";

export function HistoryScreen() {
  use(browser("Kỳ mặc định tính theo ngày hiện tại"));
  return <AppShell roles={MANAGERS}>{() => <History />}</AppShell>;
}

function History() {
  const redirectIfLoggedOut = useAuthRedirect();
  const [filters, setFilters] = useState<Filters>(() => ({ ...presetRange("today"), channel: "", cashierId: "" }));
  const cashiers = useApiData<{ id: number; fullName: string }[]>("/reports/cashiers").data ?? [];
  const report = useApiData<ReportSummary>(`/reports/summary?${toQuery(filters)}`);
  const summary = report.data;
  const error = report.error;
  const [exporting, setExporting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activePreset = matchPreset(filters);
  const update = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  async function exportCsv() {
    setExporting(true);
    try {
      const n = await exportOrdersCsv(filters);
      setToast(`Đã xuất ${n} đơn`);
    } catch (err) {
      if (!redirectIfLoggedOut(err)) setToast(errorMessage(err));
    } finally {
      setExporting(false);
      setTimeout(() => setToast(null), 2500);
    }
  }

  return (
    <div className="flex flex-col gap-4 p-5">
      {/* Bộ lọc kỳ — áp dụng cho toàn trang */}
      <div className="flex flex-wrap items-center gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => update(presetRange(p.id))}
            className={`min-h-10 rounded-lg border px-4 text-sm font-semibold ${
              activePreset === p.id ? "border-coffee bg-coffee text-white" : "border-coffee bg-white text-coffee hover:bg-foam"
            }`}
          >
            {p.label}
          </button>
        ))}
        <label className="ml-2 flex items-center gap-1 text-sm">
          <span className="sr-only">Từ ngày</span>
          <input
            type="date"
            value={filters.from}
            max={filters.to}
            onChange={(e) => e.target.value && update({ from: e.target.value })}
            className="h-10 rounded-lg border border-[#bdbdbd] bg-white px-2"
          />
        </label>
        <span>→</span>
        <label className="flex items-center gap-1 text-sm">
          <span className="sr-only">Đến ngày</span>
          <input
            type="date"
            value={filters.to}
            min={filters.from}
            onChange={(e) => e.target.value && update({ to: e.target.value })}
            className="h-10 rounded-lg border border-[#bdbdbd] bg-white px-2"
          />
        </label>
        <select
          aria-label="Kênh bán"
          value={filters.channel}
          onChange={(e) => update({ channel: e.target.value as Channel | "" })}
          className="h-10 rounded-lg border border-[#bdbdbd] bg-white px-2 text-sm"
        >
          <option value="">Kênh: Tất cả</option>
          {(Object.keys(CHANNEL_LABEL) as Channel[]).map((c) => (
            <option key={c} value={c}>
              {CHANNEL_LABEL[c]}
            </option>
          ))}
        </select>
        <select
          aria-label="Thu ngân"
          value={filters.cashierId}
          onChange={(e) => update({ cashierId: e.target.value })}
          className="h-10 rounded-lg border border-[#bdbdbd] bg-white px-2 text-sm"
        >
          <option value="">Thu ngân: Tất cả</option>
          {cashiers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.fullName}
            </option>
          ))}
        </select>
        <Button variant="outline" className="ml-auto min-h-10" disabled={exporting} onClick={exportCsv}>
          {exporting ? "Đang xuất…" : "⬇ Xuất Excel (CSV)"}
        </Button>
      </div>

      {error && <ErrorBox message={error} onRetry={report.reload} />}
      {!summary && !error && <Spinner />}

      {summary && (
        <>
          <KpiCards current={summary.current} previous={summary.previous} />
          <div className="grid gap-4 xl:grid-cols-[2fr_1fr_1fr]">
            <HourChart data={summary.byHour} />
            <ChannelChart data={summary.byChannel} />
            <TopProducts data={summary.topProducts} />
          </div>
        </>
      )}

      <OrdersTable filters={filters} />
      <Toast message={toast} />
    </div>
  );
}
