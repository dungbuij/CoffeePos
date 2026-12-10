import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { RootRedirect } from "./RootRedirect";

export default function Home() {
  return (
    <Suspense fallback={<Spinner />}>
      <RootRedirect />
    </Suspense>
  );
}
