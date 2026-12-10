"use client";

import Link from "next/link";
import type { Dispatch, SetStateAction } from "react";
import { Button } from "@/components/ui";
import {
  type CartLine,
  MAX_QTY_PER_PRODUCT,
  cartSummary,
  changeSize,
  lineError,
  parseQty,
  productQty,
  removeLine,
  setQtyText,
  stepQty,
  unitPrice,
} from "@/lib/cart";
import { CHANNEL_LABEL, SIZES, formatVND } from "@/lib/format";
import type { Channel, Surcharges } from "@/types";

const CHANNELS: Channel[] = ["counter", "grabfood", "shopeefood"];

export function CartPanel(props: {
  lines: CartLine[];
  setLines: Dispatch<SetStateAction<CartLine[]>>;
  surcharges: Surcharges;
  channel: Channel;
  setChannel: (c: Channel) => void;
  counterNo: 1 | 2;
  setCounterNo: (n: 1 | 2) => void;
  lastOrderId: string | null;
  paying: boolean;
  payError: string | null;
  onPay: () => void;
}) {
  const { lines, setLines, surcharges } = props;
  const summary = cartSummary(lines, surcharges);

  return (
    <aside className="flex w-full flex-col border-l border-line bg-white p-5 lg:w-[440px] lg:shrink-0">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">Đơn hiện tại</h2>
        <div className="flex items-center gap-2">
          <select
            aria-label="Quầy thu ngân"
            value={props.counterNo}
            onChange={(e) => props.setCounterNo(e.target.value === "2" ? 2 : 1)}
            className="h-9 rounded-md border border-line px-2 text-sm"
          >
            <option value="1">Quầy 1</option>
            <option value="2">Quầy 2</option>
          </select>
          {props.lastOrderId && (
            <Link
              href={`/receipt/${props.lastOrderId}`}
              className="rounded-md border border-coffee px-3 py-1.5 text-sm text-coffee hover:bg-foam"
            >
              ↺ In lại đơn trước
            </Link>
          )}
        </div>
      </div>

      <p className="mt-4 text-sm font-medium">Kênh bán</p>
      <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Kênh bán">
        {CHANNELS.map((c) => (
          <button
            key={c}
            role="radio"
            aria-checked={props.channel === c}
            onClick={() => props.setChannel(c)}
            className={`min-h-10 rounded-lg border text-sm font-semibold ${
              props.channel === c ? "border-coffee bg-coffee text-white" : "border-coffee text-coffee hover:bg-foam"
            }`}
          >
            {CHANNEL_LABEL[c]}
          </button>
        ))}
      </div>

      <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
        {lines.length === 0 && (
          <p className="rounded-lg border border-dashed border-line p-6 text-center text-sm text-muted">
            Chưa có món nào. Chọn món ở bên trái để thêm vào đơn.
          </p>
        )}
        {lines.map((line) => {
          const error = lineError(lines, line);
          const qty = parseQty(line.qtyText);
          const atMax = productQty(lines, line.productId) >= MAX_QTY_PER_PRODUCT;
          return (
            <div key={line.key} className={`rounded-xl border p-3 ${error ? "border-danger" : "border-line"}`}>
              <div className="flex items-start justify-between">
                <span className="font-semibold">{line.name}</span>
                <button
                  onClick={() => setLines((ls) => removeLine(ls, line.key))}
                  aria-label={`Xoá ${line.name}`}
                  className="h-8 w-8 rounded text-danger hover:bg-red-50"
                >
                  ✕
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2">
                {line.hasSizes ? (
                  <div className="flex gap-1" role="radiogroup" aria-label={`Size ${line.name}`}>
                    {SIZES.map((s) => (
                      <button
                        key={s}
                        role="radio"
                        aria-checked={line.size === s}
                        onClick={() => setLines((ls) => changeSize(ls, line.key, s))}
                        className={`h-10 w-10 rounded-md border font-semibold ${
                          line.size === s ? "border-coffee bg-coffee text-white" : "border-coffee text-coffee hover:bg-foam"
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span className="w-[128px] text-xs text-muted">Không chọn size</span>
                )}

                <div className="ml-auto flex items-center gap-1">
                  <button
                    aria-label="Giảm số lượng"
                    disabled={qty !== null && qty <= 1}
                    onClick={() => setLines((ls) => stepQty(ls, line.key, -1))}
                    className="h-10 w-10 rounded-md border border-coffee text-lg text-coffee disabled:opacity-30"
                  >
                    −
                  </button>
                  <input
                    inputMode="numeric"
                    aria-label={`Số lượng ${line.name}`}
                    aria-invalid={error !== null}
                    value={line.qtyText}
                    onChange={(e) => setLines((ls) => setQtyText(ls, line.key, e.target.value))}
                    className={`h-10 w-12 rounded-md border text-center font-bold outline-none ${
                      error ? "border-2 border-danger text-danger" : "border-[#bdbdbd]"
                    }`}
                  />
                  <button
                    aria-label="Tăng số lượng"
                    disabled={atMax}
                    onClick={() => setLines((ls) => stepQty(ls, line.key, 1))}
                    className="h-10 w-10 rounded-md border border-coffee text-lg text-coffee disabled:opacity-30"
                  >
                    +
                  </button>
                </div>
                <span className="tabular w-24 text-right font-bold">
                  {qty ? formatVND(unitPrice(line, surcharges) * qty) : "—"}
                </span>
              </div>
              {line.size === "L" && surcharges.L > 0 && (
                <p className="mt-1 text-xs font-bold text-shopee">Size L +{formatVND(surcharges.L)}</p>
              )}
              {error && <p className="mt-1 text-xs text-danger">{error}</p>}
            </div>
          );
        })}
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <div className="flex justify-between text-sm">
          <span>Tạm tính ({summary.cups} ly)</span>
          <span className="tabular">{formatVND(summary.total)}</span>
        </div>
        <div className="mt-1 flex items-baseline justify-between">
          <span className="text-lg font-bold">Tổng cộng</span>
          <span className="tabular text-3xl font-bold text-coffee">{formatVND(summary.total)}</span>
        </div>
        <p className="mt-1 text-xs italic text-muted">* Tổng chính thức do máy chủ tính lại theo giá trong hệ thống</p>
      </div>

      {props.payError && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
          ⚠ {props.payError}
        </p>
      )}

      <Button
        onClick={props.onPay}
        disabled={!summary.canPay || props.paying}
        className="mt-4 min-h-16 text-xl"
      >
        {props.paying ? "Đang thanh toán…" : `THANH TOÁN · ${formatVND(summary.total)}`}
      </Button>
      <Button
        variant="danger"
        className="mt-2"
        disabled={lines.length === 0 || props.paying}
        onClick={() => {
          if (confirm("Xoá toàn bộ món trong đơn hiện tại?")) setLines([]);
        }}
      >
        Xoá đơn
      </Button>
    </aside>
  );
}
