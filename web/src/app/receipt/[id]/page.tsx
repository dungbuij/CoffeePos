import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { ReceiptScreen } from "./ReceiptScreen";

export const metadata: Metadata = { title: "Hóa đơn" };

export default function ReceiptPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <ReceiptScreen />
    </Suspense>
  );
}
