import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { BarScreen } from "./BarScreen";

export const metadata: Metadata = { title: "Quầy pha" };

export default function BarPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <BarScreen />
    </Suspense>
  );
}
