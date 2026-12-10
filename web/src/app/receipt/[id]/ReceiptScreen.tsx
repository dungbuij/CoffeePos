"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { use, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { AppShell } from "@/components/AppShell";
import { Button, ErrorBox, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { CHANNEL_LABEL, formatDateTime, formatNumber, formatVND } from "@/lib/format";
import { SELLERS } from "@/lib/roles";
import { useAuthRedirect } from "@/lib/session";
import type { Order } from "@/types";

export function ReceiptScreen() {
  use(browser("In hóa đơn dùng window.print()"));
  return <AppShell roles={SELLERS}>{() => <Receipt />}</AppShell>;
}

function Receipt() {
  const { id } = useParams<{ id: string }>();
  const autoprint = useSearchParams().get("autoprint") === "1";
  const redirectIfLoggedOut = useAuthRedirect();
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const printed = useRef(false);

  useEffect(() => {
    api<Order>(`/orders/${encodeURIComponent(id)}`)
      .then(({ data }) => setOrder(data))
      .catch((err) => {
        if (!redirectIfLoggedOut(err)) setError(errorMessage(err));
      });
  }, [id, redirectIfLoggedOut]);

  // Vừa thanh toán xong → tự mở hộp thoại in một lần.
  useEffect(() => {
    if (order && autoprint && !printed.current) {
      printed.current = true;
      setTimeout(() => window.print(), 300);
    }
  }, [order, autoprint]);

  if (error) return <div className="p-6"><ErrorBox message={error} /></div>;
  if (!order) return <Spinner label="Đang tải hóa đơn…" />;

  return (
    <div className="flex flex-1 flex-col items-center gap-4 p-6 print:p-0">
      {autoprint && <p className="text-lg font-bold text-ok print:hidden">✅ Thanh toán thành công</p>}

      <article className="w-[360px] border border-dashed border-[#9e9e9e] bg-white p-5 font-mono text-[13px] leading-relaxed print:w-full print:border-0 print:p-0">
        <header className="text-center">
          <p className="text-lg font-bold">COFFEEPOS</p>
          <p>123 Đường ABC, Q.1, TP.HCM</p>
          <p>ĐT: 0900 000 000</p>
        </header>
        <hr className="my-2 border-dashed border-[#999]" />
        <p>
          Mã đơn: <b>{order.code}</b>
        </p>
        <p>Ngày: {formatDateTime(order.createdAt)}</p>
        <p>
          Thu ngân: {order.cashierName} · Quầy {order.counterNo}
        </p>
        <p>Kênh: {CHANNEL_LABEL[order.channel]}</p>
        <hr className="my-2 border-dashed border-[#999]" />
        <table className="w-full">
          <tbody>
            {order.items.map((i, idx) => (
              <tr key={idx} className="align-top">
                <td>
                  {i.qty}× {i.productName} ({i.size})
                  <br />
                  <span className="text-[#666]">@ {formatNumber(i.unitPrice)}</span>
                </td>
                <td className="text-right">{formatNumber(i.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <hr className="my-2 border-dashed border-[#999]" />
        <div className="flex justify-between text-[15px] font-bold">
          <span>TỔNG CỘNG</span>
          <span>{formatVND(order.total)}</span>
        </div>
        <hr className="my-2 border-dashed border-[#999]" />
        <p className="text-center">
          Cảm ơn quý khách!
          <br />
          Hẹn gặp lại ☕
        </p>
      </article>

      <div className="flex w-[360px] gap-3 print:hidden">
        <Button className="flex-1 min-h-12" onClick={() => window.print()}>
          🖨 In hóa đơn
        </Button>
        <Link
          href="/checkout"
          className="flex min-h-12 flex-1 items-center justify-center rounded-lg border border-coffee font-semibold text-coffee hover:bg-foam"
        >
          ＋ Đơn mới
        </Link>
      </div>
    </div>
  );
}
