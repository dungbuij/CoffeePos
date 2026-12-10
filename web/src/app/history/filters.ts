import { addDays, todayVN } from "@/lib/format";
import type { Channel } from "@/types";

export interface Filters {
  from: string;
  to: string;
  channel: Channel | "";
  cashierId: string;
}

export type Preset = "today" | "yesterday" | "7d" | "month";

export const PRESETS: { id: Preset; label: string }[] = [
  { id: "today", label: "Hôm nay" },
  { id: "yesterday", label: "Hôm qua" },
  { id: "7d", label: "7 ngày" },
  { id: "month", label: "Tháng này" },
];

export function presetRange(preset: Preset, now: Date = new Date()): { from: string; to: string } {
  const today = todayVN(now);
  switch (preset) {
    case "today":
      return { from: today, to: today };
    case "yesterday": {
      const y = addDays(today, -1);
      return { from: y, to: y };
    }
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "month":
      return { from: `${today.slice(0, 8)}01`, to: today };
  }
}

export function matchPreset(f: Pick<Filters, "from" | "to">, now: Date = new Date()): Preset | null {
  return PRESETS.find((p) => {
    const r = presetRange(p.id, now);
    return r.from === f.from && r.to === f.to;
  })?.id ?? null;
}

export function toQuery(f: Filters, extra: Record<string, string | number | undefined> = {}): string {
  const params = new URLSearchParams({ from: f.from, to: f.to });
  if (f.channel) params.set("channel", f.channel);
  if (f.cashierId) params.set("cashierId", f.cashierId);
  for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== "") params.set(k, String(v));
  return params.toString();
}

/** % thay đổi so với kỳ trước; null nếu kỳ trước bằng 0. */
export function deltaPct(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}
