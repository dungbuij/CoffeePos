import { api } from "@/lib/api";
import { CHANNEL_LABEL, formatDateTime } from "@/lib/format";
import type { OrderRow } from "@/types";
import { type Filters, toQuery } from "./filters";

const PAGE = 100;
const MAX_PAGES = 200; // tối đa 20.000 đơn mỗi lần xuất

const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** Tải mọi đơn theo bộ lọc hiện tại và tải xuống file CSV (Excel mở được, có BOM UTF-8). */
export async function exportOrdersCsv(filters: Filters): Promise<number> {
  const rows: OrderRow[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, meta } = await api<OrderRow[]>(`/orders?${toQuery(filters, { page, pageSize: PAGE })}`);
    rows.push(...data);
    if (rows.length >= Number(meta.total ?? 0) || data.length < PAGE) break;
  }

  const header = ["Mã đơn", "Thời gian", "Kênh", "Thu ngân", "Số ly", "Tổng tiền (VND)", "Pha chế"];
  const lines = rows.map((r) =>
    [r.code, formatDateTime(r.createdAt), CHANNEL_LABEL[r.channel], r.cashierName, r.cups, r.total, r.barStatus === "done" ? "Đã xong" : "Đang chờ"]
      .map(cell)
      .join(","),
  );
  const csv = "﻿" + [header.map(cell).join(","), ...lines].join("\r\n");

  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `coffeepos-don-${filters.from}_${filters.to}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  return rows.length;
}
