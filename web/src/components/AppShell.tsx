"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { api } from "@/lib/api";
import { NAV_ITEMS, ROLE_LABEL, homeFor } from "@/lib/roles";
import { useSession } from "@/lib/session";
import type { Role, User } from "@/types";
import { ErrorBox, Spinner } from "./ui";

/** Khung chung: thanh điều hướng theo vai trò + chặn truy cập trái quyền (403). */
export function AppShell({ roles, children }: { roles: readonly Role[]; children: (user: User) => ReactNode }) {
  const session = useSession(roles);
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await api("/auth/logout", { method: "POST" }).catch(() => undefined);
    router.replace("/login");
  }

  if (session.status === "loading") return <Spinner />;
  if (session.status === "error") {
    return (
      <div className="p-6">
        <ErrorBox message={session.message} onRetry={() => location.reload()} />
      </div>
    );
  }

  const { user } = session;
  const nav = NAV_ITEMS.filter((n) => n.roles.includes(user.role));

  return (
    <div className="flex min-h-screen flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 bg-coffee px-5 text-white print:hidden">
        <Link href={homeFor(user.role)} className="mr-6 text-lg font-bold">
          ☕ CoffeePOS
        </Link>
        <nav className="flex gap-1">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={`rounded-md px-4 py-1.5 text-sm ${
                pathname.startsWith(n.href) ? "bg-coffee-soft font-bold" : "text-[#F3E5D8] hover:bg-coffee-soft/60"
              }`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <span className="ml-auto text-sm">
          👤 {user.fullName} ({ROLE_LABEL[user.role]})
        </span>
        <button onClick={logout} className="ml-3 rounded-md border border-[#F3E5D8] px-3 py-1 text-sm hover:bg-coffee-soft">
          Đăng xuất
        </button>
      </header>

      <main className="flex flex-1 flex-col">
        {session.status === "forbidden" ? <Forbidden home={homeFor(user.role)} /> : children(user)}
      </main>
    </div>
  );
}

function Forbidden({ home }: { home: string }) {
  return (
    <div className="m-auto max-w-md p-10 text-center">
      <p className="text-5xl font-bold text-coffee">403</p>
      <p className="mt-3 text-lg">Bạn không có quyền truy cập màn hình này.</p>
      <Link href={home} className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-coffee px-5 font-semibold text-white hover:bg-coffee-dark">
        Về màn hình của tôi
      </Link>
    </div>
  );
}
