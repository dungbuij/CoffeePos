"use client";

import { useState } from "react";
import { formatVND } from "@/lib/format";
import type { Product } from "@/types";

const CATEGORY_ICON: Record<string, string> = { "Cà phê": "☕", Trà: "🍵", "Đá xay": "🥤", Bánh: "🥐" };

export function MenuGrid({
  products,
  categories,
  onAdd,
}: {
  products: Product[];
  categories: string[];
  onAdd: (p: Product) => void;
}) {
  const [category, setCategory] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const keyword = search.trim().toLowerCase();
  const visible = products.filter(
    (p) => (!category || p.categoryName === category) && (!keyword || p.name.toLowerCase().includes(keyword)),
  );

  return (
    <section className="flex-1 p-5">
      <input
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="🔍 Tìm món…"
        aria-label="Tìm món"
        className="h-11 w-full max-w-md rounded-lg border border-[#bdbdbd] bg-white px-3 outline-none focus:border-coffee"
      />

      <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Danh mục">
        {[null, ...categories].map((c) => (
          <button
            key={c ?? "all"}
            role="tab"
            aria-selected={category === c}
            onClick={() => setCategory(c)}
            className={`min-h-11 min-w-28 rounded-lg border px-4 font-medium ${
              category === c ? "border-coffee bg-coffee text-white" : "border-coffee bg-white text-coffee hover:bg-foam"
            }`}
          >
            {c ?? "Tất cả"}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-10 text-center text-muted">Không có món phù hợp.</p>
      ) : (
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {visible.map((p) => (
            <button
              key={p.id}
              disabled={!p.isAvailable}
              onClick={() => onAdd(p)}
              aria-label={p.isAvailable ? `Thêm ${p.name}` : `${p.name} — hết hàng`}
              className="group relative flex flex-col rounded-xl border border-line bg-white p-3 text-left transition hover:border-coffee hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-line"
            >
              <div className="flex h-24 items-center justify-center rounded-lg bg-foam text-4xl" aria-hidden>
                {CATEGORY_ICON[p.categoryName] ?? "☕"}
              </div>
              {!p.isAvailable && (
                <span className="absolute right-4 top-4 rounded bg-danger px-2 py-0.5 text-xs font-bold text-white">HẾT HÀNG</span>
              )}
              <span className="mt-3 font-semibold">{p.name}</span>
              <span className="tabular font-bold text-coffee">từ {formatVND(p.basePrice)}</span>
              <span
                className={`mt-3 rounded-lg border py-2 text-center text-sm font-semibold ${
                  p.isAvailable ? "border-coffee text-coffee group-hover:bg-coffee group-hover:text-white" : "border-transparent bg-foam text-muted"
                }`}
              >
                {p.isAvailable ? "+ Thêm" : "Tạm hết"}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
