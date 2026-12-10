import type { Channel, Size } from "@/types";

export const VN_TZ = "Asia/Ho_Chi_Minh";

const vnd = new Intl.NumberFormat("vi-VN");

/** 29000 → "29.000đ". Tiền luôn là số nguyên VND. */
export function formatVND(amount: number): string {
  return `${vnd.format(amount)}đ`;
}

export function formatNumber(n: number): string {
  return vnd.format(n);
}

// Ghép thủ công từ các phần ngày/giờ: định dạng mặc định của vi-VN là "23:04 10-12", khó đọc trên hóa đơn.
const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: VN_TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function vnParts(iso: string) {
  const p = Object.fromEntries(partsFmt.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { d: p.day, m: p.month, y: p.year, hh: p.hour, mm: p.minute };
}

/** "23:04" */
export const formatTime = (iso: string) => {
  const p = vnParts(iso);
  return `${p.hh}:${p.mm}`;
};
/** "10/12/2026 23:04" */
export const formatDateTime = (iso: string) => {
  const p = vnParts(iso);
  return `${p.d}/${p.m}/${p.y} ${p.hh}:${p.mm}`;
};
/** "10/12 23:04" */
export const formatShortDateTime = (iso: string) => {
  const p = vnParts(iso);
  return `${p.d}/${p.m} ${p.hh}:${p.mm}`;
};

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD (dùng cho bộ lọc báo cáo). */
export function todayVN(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: VN_TZ }).format(now);
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function formatIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function minutesSince(iso: string, now: number): number {
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
}

export const CHANNEL_LABEL: Record<Channel, string> = {
  counter: "Tại quầy",
  grabfood: "GrabFood",
  shopeefood: "ShopeeFood",
};

export const SIZES: Size[] = ["S", "M", "L"];
