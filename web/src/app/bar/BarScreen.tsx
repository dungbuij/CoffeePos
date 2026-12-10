"use client";

import { use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { AppShell } from "@/components/AppShell";
import { Button, ChannelBadge, ErrorBox, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatTime, minutesSince } from "@/lib/format";
import { BAR } from "@/lib/roles";
import { useAuthRedirect } from "@/lib/session";
import { useApiData } from "@/lib/use-api";
import type { BarTicket } from "@/types";

const REFRESH_MS = 10_000;
const LATE_MINUTES = 10;

export function BarScreen() {
  use(browser("Thời gian chờ tính theo đồng hồ máy pha chế"));
  return <AppShell roles={BAR}>{() => <Bar />}</AppShell>;
}

function Bar() {
  const redirectIfLoggedOut = useAuthRedirect();
  const tickets = useApiData<{ pending: BarTicket[]; done: BarTicket[] }>("/bar/orders");
  const { data, reload } = tickets;
  const updatedAt = tickets.loadedAt ?? 0;
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const error = actionError ?? tickets.error;

  // Tự làm mới; effect bị huỷ khi rời màn hình nên không gọi API thừa.
  useEffect(() => {
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  async function setStatus(id: number, status: "done" | "pending") {
    setBusyId(id);
    setActionError(null);
    try {
      await api(`/bar/orders/${id}`, { method: "PATCH", json: { status } });
      reload();
    } catch (err) {
      if (!redirectIfLoggedOut(err)) setActionError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  if (!data) return error ? <div className="p-6"><ErrorBox message={error} onRetry={reload} /></div> : <Spinner />;

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <section className="flex-1 p-5">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Chờ pha ({data.pending.length})</h1>
          <span className="text-sm italic text-muted">⟳ Tự làm mới · cập nhật {formatTime(new Date(updatedAt).toISOString())}</span>
        </div>
        {error && <div className="mt-3"><ErrorBox message={error} onRetry={reload} /></div>}

        {data.pending.length === 0 ? (
          <p className="mt-16 text-center text-lg text-muted">🎉 Không còn đơn nào chờ pha.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.pending.map((t) => {
              const wait = minutesSince(t.createdAt, updatedAt);
              const late = wait >= LATE_MINUTES;
              return (
                <article
                  key={t.id}
                  className={`flex flex-col rounded-xl bg-white p-4 ${late ? "border-[3px] border-danger" : "border border-line"}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-bold">#{t.code.slice(-4)}</span>
                    <ChannelBadge channel={t.channel} />
                  </div>
                  <p className={`mt-1 text-sm ${late ? "font-bold text-danger" : "italic text-muted"}`}>
                    {formatTime(t.createdAt)} · {wait === 0 ? "vừa xong" : `${wait} phút`}
                  </p>
                  <ul className="mt-3 flex-1 space-y-1 border-t border-line pt-3 text-lg">
                    {t.items.map((i, idx) => (
                      <li key={idx}>
                        • {i.qty}× {i.productName} — {i.size}
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant="success"
                    className="mt-4 min-h-14 text-lg"
                    disabled={busyId === t.id}
                    onClick={() => setStatus(t.id, "done")}
                  >
                    ✓ Đã pha xong
                  </Button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <aside className="w-full border-l border-line bg-white p-5 lg:w-[380px]">
        <h2 className="text-lg font-bold">Đã pha xong (gần đây)</h2>
        {data.done.length === 0 && <p className="mt-4 text-sm text-muted">Chưa có.</p>}
        <ul className="mt-3 space-y-2">
          {data.done.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-lg bg-[#f5f5f5] px-3 py-2">
              <span className="font-medium text-muted line-through">#{t.code.slice(-4)}</span>
              <span className="text-sm italic text-muted">xong {t.barDoneAt ? formatTime(t.barDoneAt) : ""}</span>
              <Button
                variant="outline"
                className="ml-auto min-h-9 px-3 text-xs"
                disabled={busyId === t.id}
                onClick={() => setStatus(t.id, "pending")}
              >
                Hoàn tác
              </Button>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
