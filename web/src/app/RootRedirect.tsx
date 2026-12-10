"use client";

import { useRouter } from "next/navigation";
import { use, useEffect } from "react";
import { browser } from "react-dom";
import { Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { homeFor } from "@/lib/roles";
import type { User } from "@/types";

/** "/" → màn hình chính theo vai trò, hoặc trang đăng nhập. */
export function RootRedirect() {
  use(browser("Cần cookie đăng nhập của trình duyệt"));
  const router = useRouter();

  useEffect(() => {
    api<User>("/auth/me")
      .then(({ data }) => router.replace(homeFor(data.role)))
      .catch(() => router.replace("/login"));
  }, [router]);

  return <Spinner label="Đang chuyển hướng…" />;
}
