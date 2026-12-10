"use client";

import { use, useState } from "react";
import { browser } from "react-dom";
import { AppShell } from "@/components/AppShell";
import { Badge, Button, ErrorBox, Spinner, Toast } from "@/components/ui";

import { formatVND } from "@/lib/format";
import { ADMIN } from "@/lib/roles";
import { useApiData } from "@/lib/use-api";
import type { Category, Product, Surcharges } from "@/types";
import { ProductForm } from "./ProductForm";

export function ProductsScreen() {
  use(browser("Màn quản trị sau đăng nhập"));
  return <AppShell roles={ADMIN}>{() => <Products />}</AppShell>;
}

type Editing = { mode: "create" } | { mode: "edit"; product: Product } | null;

function Products() {
  const productsApi = useApiData<Product[]>("/products");
  const categoriesApi = useApiData<Category[]>("/categories");
  const products = productsApi.data;
  const categories = categoriesApi.data ?? [];
  const surcharges = (productsApi.meta.surcharges as Surcharges | undefined) ?? { S: 0, M: 0, L: 0 };
  const error = productsApi.error ?? categoriesApi.error;
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [editing, setEditing] = useState<Editing>(null);
  const [toast, setToast] = useState<string | null>(null);

  function onSaved(saved: Product, created: boolean) {
    setToast(created ? `Đã thêm "${saved.name}"` : `Đã lưu "${saved.name}"`);
    setTimeout(() => setToast(null), 2500);
    setEditing({ mode: "edit", product: saved });
    productsApi.reload();
  }

  const retry = () => {
    productsApi.reload();
    categoriesApi.reload();
  };

  if (!products) return error ? <div className="p-6"><ErrorBox message={error} onRetry={retry} /></div> : <Spinner />;

  const keyword = search.trim().toLowerCase();
  const visible = products.filter(
    (p) => (!categoryId || p.categoryId === Number(categoryId)) && (!keyword || p.name.toLowerCase().includes(keyword)),
  );
  const editingId = editing?.mode === "edit" ? editing.product.id : null;

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <section className="flex-1 p-5">
        <h1 className="text-2xl font-bold">Sản phẩm</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Tìm món…"
            aria-label="Tìm món"
            className="h-10 w-72 rounded-lg border border-[#bdbdbd] bg-white px-3 outline-none focus:border-coffee"
          />
          <select
            aria-label="Danh mục"
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="h-10 rounded-lg border border-[#bdbdbd] bg-white px-2"
          >
            <option value="">Danh mục: Tất cả</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Button className="ml-auto" onClick={() => setEditing({ mode: "create" })}>
            ＋ Thêm món
          </Button>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-foam text-left text-[#4e342e]">
                <th className="px-3 py-2.5">Tên món</th>
                <th className="px-3 py-2.5">Danh mục</th>
                <th className="px-3 py-2.5 text-right">Giá S/M</th>
                <th className="px-3 py-2.5 text-right">Giá L</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-3 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.id} className={`border-b border-[#eee] ${editingId === p.id ? "bg-[#fff3e0]" : ""}`}>
                  <td className="px-3 py-2.5 font-semibold">{p.name}</td>
                  <td className="px-3 py-2.5">{p.categoryName}</td>
                  <td className="tabular px-3 py-2.5 text-right">{formatVND(p.basePrice)}</td>
                  <td className="tabular px-3 py-2.5 text-right">
                    {p.categoryName === "Bánh" ? "—" : formatVND(p.basePrice + surcharges.L)}
                  </td>
                  <td className="px-3 py-2.5">
                    {p.isAvailable ? <Badge tone="ok">Đang bán</Badge> : <Badge tone="danger">Hết hàng</Badge>}
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      onClick={() => setEditing({ mode: "edit", product: p })}
                      className="rounded-md border border-coffee px-3 py-1 text-coffee hover:bg-foam"
                    >
                      ✎ Sửa
                    </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-muted">
                    Không có món phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <ProductForm
          key={editing.mode === "edit" ? `edit-${editing.product.id}-${editing.product.updatedAt}` : "create"}
          product={editing.mode === "edit" ? editing.product : null}
          categories={categories}
          surchargeL={surcharges.L}
          onClose={() => setEditing(null)}
          onSaved={onSaved}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}
