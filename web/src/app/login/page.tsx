import type { Metadata } from "next";
import { Suspense } from "react";
import { Spinner } from "@/components/ui";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 items-center bg-coffee px-5 text-lg font-bold text-white">☕ CoffeePOS</header>
      <main className="flex flex-1 items-center justify-center p-6">
        <Suspense fallback={<Spinner />}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
