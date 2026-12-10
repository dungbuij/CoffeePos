"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { Role, User } from "@/types";
import { api, errorMessage, isUnauthenticated } from "./api";

export type SessionState =
  | { status: "loading" }
  | { status: "ready"; user: User }
  | { status: "forbidden"; user: User }
  | { status: "error"; message: string };

/** Lấy người dùng hiện tại; chưa đăng nhập → chuyển về /login?next=... */
export function useSession(roles: readonly Role[]): SessionState {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    api<User>("/auth/me")
      .then(({ data }) => {
        if (alive) setState(roles.includes(data.role) ? { status: "ready", user: data } : { status: "forbidden", user: data });
      })
      .catch((err) => {
        if (!alive) return;
        if (isUnauthenticated(err)) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        else setState({ status: "error", message: errorMessage(err) });
      });
    return () => {
      alive = false;
    };
  }, [roles, pathname, router]);

  return state;
}

/** Dùng trong các thao tác giữa phiên: hết hạn đăng nhập → về trang đăng nhập. */
export function useAuthRedirect() {
  const router = useRouter();
  const pathname = usePathname();
  return useCallback(
    (err: unknown): boolean => {
      if (!isUnauthenticated(err)) return false;
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return true;
    },
    [router, pathname],
  );
}
