"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { Badge, Card, ChannelBadge, ErrorBox, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatShortDateTime, formatVND } from "@/lib/format";
import { useAuthRedirect } from "@/lib/session";
import type { Order, OrderRow } from "@/types";
import { type Filters, toQuery } from "./filters";

const PAGE_SIZE = 10;

export function OrdersTable({ filters }: { filters: Filters }) {
  const redirectIfLoggedOut = useAuthRedirect();
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<OrderRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [detail, setDetail] = useState<Order | null>(null);

  // Gõ tìm mã: chờ 300ms mới gọi API.
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Đổi bộ lọc hoặc từ khoá → quay về trang 1.
  const [prevKey, setPrevKey] = useState("");
  const key = `${toQuery(filters)}|${q}`;
  if (key !== prevKey) {
    setPrevKey(key);
    setPage(1);
  }

  useEffect(() => {
    let alive = true;
    api<OrderRow[]>(`/orders?${toQuery(filters, { q, page, pageSize: PAGE_SIZE })}`)
      .then(({ data, meta }) => {
        if (!alive) return;
        setRows(data);
        setTotal(Number(meta.total ?? 0));
        setError(null);
      })
      .catch((err) => {
        if (alive && !redirectIfLoggedOut(err)) setError(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, [filters, q, page, redirectIfLoggedOut]);

  async function toggleDetail(id: number) {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    try {
      setDetail((await api<Order>(`/orders/${id}`)).data);
    } catch (err) {
      if (!redirectIfLoggedOut(err)) setError(errorMessage(err));
    }
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Lịch sử đơn</h2>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Tìm mã CP-…"
          aria-label="Tìm mã đơn"
          className="h-10 w-72 rounded-lg border border-[#bdbdbd] px-3 outline-none focus:border-coffee"
        />
      </div>

      {error && <div className="mt-3"><ErrorBox message={error} /></div>}
      {!rows && !error && <Spinner />}

      {rows && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foam text-left text-[#4e342e]">
                <th className="px-3 py-2.5">Mã đơn</th>
                <th className="px-3 py-2.5">Thời gian</th>
                <th className="px-3 py-2.5">Kênh</th>
                <th className="px-3 py-2.5">Thu ngân</th>
                <th className="px-3 py-2.5 text-right">Số ly</th>
                <th className="px-3 py-2.5 text-right">Tổng tiền</th>
                <th className="px-3 py-2.5">Pha chế</th>
                <th className="px-3 py-2.5">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-muted">
                    Không có đơn trong kỳ này.
                  </td>
                </tr>
              )}
              {rows.map((r) => (
                <Fragment key={r.id}>
                  <tr className="border-b border-[#eee]">
                    <td className="px-3 py-2 font-mono">{r.code}</td>
                    <td className="px-3 py-2">{formatShortDateTime(r.createdAt)}</td>
                    <td className="px-3 py-2"><ChannelBadge channel={r.channel} /></td>
                    <td className="px-3 py-2">{r.cashierName}</td>
                    <td className="tabular px-3 py-2 text-right">{r.cups}</td>
                    <td className="tabular px-3 py-2 text-right font-semibold">{formatVND(r.total)}</td>
                    <td className="px-3 py-2">
                      {r.barStatus === "done" ? <Badge tone="ok">Đã xong</Badge> : <Badge tone="warn">Đang chờ</Badge>}
                    </td>
                    <td className="flex gap-2 px-3 py-2">
                      <button
                        onClick={() => toggleDetail(r.id)}
                        aria-expanded={openId === r.id}
                        className="rounded-md border border-coffee px-3 py-1 text-coffee hover:bg-foam"
                      >
                        {openId === r.id ? "Ẩn" : "Xem"}
                      </button>
                      <Link href={`/receipt/${r.id}`} className="rounded-md border border-coffee px-3 py-1 text-coffee hover:bg-foam">
                        In lại
                      </Link>
                    </td>
                  </tr>
                  {openId === r.id && (
                    <tr className="bg-[#fffaf3]">
                      <td colSpan={8} className="px-6 py-3">
                        {!detail ? (
                          "Đang tải…"
                        ) : (
                          <ul className="grid gap-1 sm:grid-cols-2">
                            {detail.items.map((i, idx) => (
                              <li key={idx}>
                                {i.qty}× {i.productName} ({i.size}) — {formatVND(i.unitPrice)} = <b>{formatVND(i.lineTotal)}</b>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="italic text-muted">
          {total === 0 ? "0 đơn" : `Hiển thị ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} / ${total} đơn · mới nhất trước`}
        </span>
        <div className="flex items-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="h-9 w-9 rounded-md border border-coffee text-coffee disabled:opacity-30"
            aria-label="Trang trước"
          >
            ‹
          </button>
          <span className="tabular">
            {page} / {pages}
          </span>
          <button
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
            className="h-9 w-9 rounded-md border border-coffee text-coffee disabled:opacity-30"
            aria-label="Trang sau"
          >
            ›
          </button>
        </div>
      </div>
    </Card>
  );
}
