import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ProductsScreen } from "./ProductsScreen";

export const metadata: Metadata = { title: "Sản phẩm" };

export default function ProductsPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <ProductsScreen />
    </Suspense>
  );
}
