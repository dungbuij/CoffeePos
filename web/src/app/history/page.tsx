import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { HistoryScreen } from "./HistoryScreen";

export const metadata: Metadata = { title: "Lịch sử & Doanh thu" };

export default function HistoryPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <HistoryScreen />
    </Suspense>
  );
}
