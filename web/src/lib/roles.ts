import type { Role } from "@/types";

// Khớp phân quyền ở server (server/src/auth.ts). UI chỉ ẩn/hiện; server mới là nơi chặn thật.
export const SELLERS: readonly Role[] = ["cashier", "manager", "admin"];
export const MANAGERS: readonly Role[] = ["manager", "admin"];
export const ADMIN: readonly Role[] = ["admin"];
export const BAR: readonly Role[] = ["barista"];

export const NAV_ITEMS = [
  { href: "/checkout", label: "Bán hàng", roles: SELLERS },
  { href: "/history", label: "Lịch sử & Doanh thu", roles: MANAGERS },
  { href: "/products", label: "Sản phẩm", roles: ADMIN },
  { href: "/bar", label: "Quầy pha", roles: BAR },
] as const;

export const ROLE_LABEL: Record<Role, string> = {
  cashier: "Thu ngân",
  manager: "Quản lý",
  admin: "Chủ quán",
  barista: "Pha chế",
};

export function homeFor(role: Role): string {
  return role === "barista" ? "/bar" : "/checkout";
}

/** Chỉ chấp nhận đường dẫn nội bộ để tránh open redirect qua ?next= */
export function safeNext(next: string | null): string | null {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : null;
}
