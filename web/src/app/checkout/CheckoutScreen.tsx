"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useMemo, useState } from "react";
import { browser } from "react-dom";
import { AppShell } from "@/components/AppShell";
import { ErrorBox, Spinner } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { type CartLine, addProduct, toOrderItems } from "@/lib/cart";
import { SELLERS } from "@/lib/roles";
import { useAuthRedirect } from "@/lib/session";
import { useApiData } from "@/lib/use-api";
import type { Channel, Order, Product, Surcharges } from "@/types";
import { CartPanel } from "./CartPanel";
import { MenuGrid } from "./MenuGrid";

export const LAST_ORDER_KEY = "coffeepos.lastOrderId";
const COUNTER_KEY = "coffeepos.counterNo";
const NO_SURCHARGE: Surcharges = { S: 0, M: 0, L: 0 };

export function CheckoutScreen() {
  use(browser("Giỏ hàng và số quầy lưu trên máy bán hàng"));
  return <AppShell roles={SELLERS}>{() => <Checkout />}</AppShell>;
}

function Checkout() {
  const router = useRouter();
  const redirectIfLoggedOut = useAuthRedirect();
  const menu = useApiData<Product[]>("/products");
  const products = menu.data;
  const surcharges = (menu.meta.surcharges as Surcharges | undefined) ?? NO_SURCHARGE;

  const [lines, setLines] = useState<CartLine[]>([]);
  const [channel, setChannel] = useState<Channel>("counter");
  const [counterNo, setCounterNo] = useState<1 | 2>(() => (localStorage.getItem(COUNTER_KEY) === "2" ? 2 : 1));
  const [lastOrderId] = useState(() => localStorage.getItem(LAST_ORDER_KEY));
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  useEffect(() => localStorage.setItem(COUNTER_KEY, String(counterNo)), [counterNo]);

  const categories = useMemo(() => [...new Set((products ?? []).map((p) => p.categoryName))], [products]);

  async function pay() {
    setPaying(true);
    setPayError(null);
    try {
      const { data } = await api<Order>("/orders", {
        method: "POST",
        json: { channel, counterNo, items: toOrderItems(lines) },
      });
      localStorage.setItem(LAST_ORDER_KEY, String(data.id));
      setLines([]);
      setChannel("counter");
      router.push(`/receipt/${data.id}?autoprint=1`);
    } catch (err) {
      if (!redirectIfLoggedOut(err)) {
        setPayError(errorMessage(err));
        setPaying(false);
        menu.reload(); // món có thể vừa hết hàng / đổi giá
      }
    }
  }

  if (!products) {
    return menu.error ? (
      <div className="p-6"><ErrorBox message={menu.error} onRetry={menu.reload} /></div>
    ) : (
      <Spinner label="Đang tải menu…" />
    );
  }

  return (
    <div className="flex flex-1 flex-col lg:flex-row">
      <MenuGrid
        products={products}
        categories={categories}
        onAdd={(p) => {
          setPayError(null);
          setLines((ls) => addProduct(ls, p));
        }}
      />
      <CartPanel
        lines={lines}
        setLines={setLines}
        surcharges={surcharges}
        channel={channel}
        setChannel={setChannel}
        counterNo={counterNo}
        setCounterNo={setCounterNo}
        lastOrderId={lastOrderId}
        paying={paying}
        payError={payError}
        onPay={pay}
      />
    </div>
  );
}
