import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { CheckoutScreen } from "./CheckoutScreen";

export const metadata: Metadata = { title: "Bán hàng" };

export default function CheckoutPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <CheckoutScreen />
    </Suspense>
  );
}
