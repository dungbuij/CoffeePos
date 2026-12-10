"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, use, useEffect, useState } from "react";
import { browser } from "react-dom";
import { Button, Card } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { homeFor, safeNext } from "@/lib/roles";
import type { User } from "@/types";

export function LoginForm() {
  use(browser("Đọc ?next= và kiểm tra phiên đăng nhập hiện có"));
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Đã đăng nhập rồi thì vào thẳng màn hình chính.
  useEffect(() => {
    api<User>("/auth/me")
      .then(({ data }) => router.replace(next ?? homeFor(data.role)))
      .catch(() => undefined);
  }, [router, next]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { data } = await api<User>("/auth/login", { method: "POST", json: { username, password } });
      router.replace(next ?? homeFor(data.role));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <Card className="w-full max-w-sm p-8 shadow-sm">
      <h1 className="text-center text-3xl font-bold text-coffee">☕ CoffeePOS</h1>
      <p className="mt-1 text-center text-sm text-muted">Đăng nhập để bắt đầu ca làm</p>

      <form onSubmit={submit} className="mt-6 flex flex-col gap-4">
        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger">
            ⚠ {error}
          </div>
        )}
        <label className="flex flex-col gap-1 text-sm font-medium">
          Tên đăng nhập
          <input
            autoFocus
            required
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="h-11 rounded-lg border border-[#bdbdbd] px-3 text-base outline-none focus:border-coffee"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Mật khẩu
          <input
            required
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 rounded-lg border border-[#bdbdbd] px-3 text-base outline-none focus:border-coffee"
          />
        </label>
        <Button type="submit" disabled={busy} className="mt-2 min-h-12 text-base">
          {busy ? "Đang đăng nhập…" : "Đăng nhập"}
        </Button>
        <p className="text-center text-xs text-muted">Quên mật khẩu? Liên hệ chủ quán</p>
      </form>
    </Card>
  );
}
