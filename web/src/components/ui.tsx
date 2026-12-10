import type { ButtonHTMLAttributes, ReactNode } from "react";
import { CHANNEL_LABEL } from "@/lib/format";
import type { Channel } from "@/types";

type Variant = "primary" | "outline" | "danger" | "success" | "ghost";

const VARIANT: Record<Variant, string> = {
  primary: "bg-coffee text-white hover:bg-coffee-dark disabled:bg-foam disabled:text-muted",
  outline: "bg-white text-coffee border border-coffee hover:bg-foam disabled:opacity-40",
  danger: "bg-white text-danger border border-danger hover:bg-red-50 disabled:opacity-40",
  success: "bg-ok text-white hover:brightness-95 disabled:opacity-50",
  ghost: "text-coffee hover:bg-foam disabled:opacity-40",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 font-semibold transition disabled:cursor-not-allowed ${VARIANT[variant]} ${className}`}
    />
  );
}

const CHANNEL_STYLE: Record<Channel, string> = {
  counter: "bg-foam text-coffee",
  grabfood: "bg-grab-bg text-grab",
  shopeefood: "bg-shopee-bg text-shopee",
};

export function ChannelBadge({ channel }: { channel: Channel }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${CHANNEL_STYLE[channel]}`}>
      {CHANNEL_LABEL[channel]}
    </span>
  );
}

export function Badge({ tone, children }: { tone: "ok" | "warn" | "danger"; children: ReactNode }) {
  const cls = { ok: "bg-green-50 text-ok", warn: "bg-amber-50 text-amber-700", danger: "bg-red-50 text-danger" }[tone];
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{children}</span>;
}

export function Spinner({ label = "Đang tải…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-3 p-10 text-muted">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-latte border-t-coffee" />
      {label}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-danger">
      <span>⚠ {message}</span>
      {onRetry && (
        <Button variant="danger" className="min-h-9" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}

export function Card({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-xl border border-line bg-white ${className}`}>{children}</div>;
}

export function Toast({ message, tone = "ok" }: { message: string | null; tone?: "ok" | "danger" }) {
  if (!message) return null;
  return (
    <div
      role="status"
      className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg px-5 py-3 font-semibold text-white shadow-lg ${
        tone === "ok" ? "bg-ok" : "bg-danger"
      }`}
    >
      {message}
    </div>
  );
}
