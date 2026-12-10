"use client";

import { type FormEvent, useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { formatDateTime, formatVND } from "@/lib/format";
import { useAuthRedirect } from "@/lib/session";
import type { Category, PriceChange, Product } from "@/types";

const inputCls = "h-11 w-full rounded-lg border border-[#bdbdbd] bg-white px-3 outline-none focus:border-coffee";

function parsePrice(text: string): number | null {
  const digits = text.replace(/[.\s,đ]/g, "");
  if (!/^\d+$/.test(digits)) return null;
  const n = Number(digits);
  return n > 0 && n <= 10_000_000 ? n : null;
}

export function ProductForm({
  product,
  categories,
  surchargeL,
  onClose,
  onSaved,
}: {
  product: Product | null;
  categories: Category[];
  surchargeL: number;
  onClose: () => void;
  onSaved: (p: Product, created: boolean) => void;
}) {
  const redirectIfLoggedOut = useAuthRedirect();
  const [name, setName] = useState(product?.name ?? "");
  const [categoryId, setCategoryId] = useState(String(product?.categoryId ?? categories[0]?.id ?? ""));
  const [priceText, setPriceText] = useState(product ? String(product.basePrice) : "");
  const [isAvailable, setIsAvailable] = useState(product?.isAvailable ?? true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<PriceChange[] | null>(null);

  useEffect(() => {
    if (!product) return;
    api<PriceChange[]>(`/products/${product.id}/price-history`)
      .then(({ data }) => setHistory(data))
      .catch((err) => redirectIfLoggedOut(err));
  }, [product, redirectIfLoggedOut]);

  const price = parsePrice(priceText);
  const categoryName = categories.find((c) => c.id === Number(categoryId))?.name;
  const hasSizes = categoryName !== "Bánh";

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || price === null || !categoryId) return;
    setBusy(true);
    setError(null);
    const body = { name: name.trim(), categoryId: Number(categoryId), basePrice: price, isAvailable };
    try {
      const { data } = product
        ? await api<Product>(`/products/${product.id}`, { method: "PATCH", json: body })
        : await api<Product>("/products", { method: "POST", json: body });
      onSaved(data, !product);
    } catch (err) {
      if (!redirectIfLoggedOut(err)) setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="w-full border-l-2 border-coffee bg-white p-5 lg:w-[420px] lg:shrink-0">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">{product ? `Sửa món: ${product.name}` : "Thêm món"}</h2>
        <button onClick={onClose} aria-label="Đóng" className="h-9 w-9 rounded text-muted hover:bg-foam">
          ✕
        </button>
      </div>

      <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm font-medium">
          Tên món *
          <input required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} className={inputCls} />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Danh mục *
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Giá gốc {hasSizes ? "(size S/M)" : ""} *
          <div className="relative">
            <input
              required
              inputMode="numeric"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              aria-invalid={priceText !== "" && price === null}
              className={`${inputCls} pr-8 ${priceText !== "" && price === null ? "border-2 border-danger" : ""}`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">đ</span>
          </div>
          <span className={`text-xs ${priceText !== "" && price === null ? "text-danger" : "italic text-muted"}`}>
            Số nguyên lớn hơn 0, đơn vị đồng
          </span>
        </label>

        {hasSizes && (
          <div className="flex flex-col gap-1 text-sm font-medium">
            Giá size L (tự tính)
            <div className="flex h-11 items-center rounded-lg border border-[#e0e0e0] bg-[#f5f5f5] px-3 text-[#6d4c41]">
              {price !== null ? formatVND(price + surchargeL) : "—"}
              <span className="ml-2 text-xs text-muted">= giá gốc + {formatVND(surchargeL)}</span>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1 text-sm font-medium">
          Trạng thái
          <div className="flex gap-2" role="radiogroup" aria-label="Trạng thái bán">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                type="button"
                role="radio"
                aria-checked={isAvailable === v}
                onClick={() => setIsAvailable(v)}
                className={`min-h-10 w-32 rounded-lg border font-semibold ${
                  isAvailable === v ? "border-coffee bg-coffee text-white" : "border-coffee text-coffee hover:bg-foam"
                }`}
              >
                {v ? "Đang bán" : "Hết hàng"}
              </button>
            ))}
          </div>
        </div>

        <p className="rounded-lg border border-[#90caf9] bg-[#e3f2fd] px-3 py-2 text-xs text-[#1565c0]">
          ℹ Giá mới áp dụng cho đơn tạo sau khi lưu. Đơn cũ giữ giá lúc bán.
        </p>

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
            ⚠ {error}
          </p>
        )}

        <div className="flex gap-2">
          <Button type="submit" className="flex-1 min-h-12" disabled={busy || !name.trim() || price === null}>
            {busy ? "Đang lưu…" : product ? "Lưu thay đổi" : "Thêm món"}
          </Button>
          <Button variant="outline" className="min-h-12 w-28" onClick={onClose}>
            Huỷ
          </Button>
        </div>
      </form>

      {product && (
        <section className="mt-6">
          <h3 className="text-sm font-bold">Lịch sử đổi giá</h3>
          {history === null ? (
            <p className="mt-2 text-xs text-muted">Đang tải…</p>
          ) : history.length === 0 ? (
            <p className="mt-2 text-xs text-muted">Chưa đổi giá lần nào.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs">
              {history.map((h, i) => (
                <li key={i} className="flex justify-between gap-2">
                  <span className="tabular">
                    {formatVND(h.oldPrice)} → <b>{formatVND(h.newPrice)}</b>
                  </span>
                  <span className="text-muted">
                    {h.changedBy ?? "?"} · {formatDateTime(h.changedAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </aside>
  );
}
