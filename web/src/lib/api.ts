// Gọi backend qua proxy /api (next.config.ts). Response chuẩn: { data, error, meta }.

export interface ApiIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: ApiIssue[],
  ) {
    super(message);
  }
}

interface ApiBody<T> {
  data: T;
  error: { code: string; message: string; details?: ApiIssue[] } | null;
  meta?: Record<string, unknown>;
}

type ApiInit = Omit<RequestInit, "body"> & { json?: unknown };

export async function api<T>(path: string, init: ApiInit = {}): Promise<{ data: T; meta: Record<string, unknown> }> {
  const { json, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...rest,
      credentials: "same-origin",
      cache: "no-store",
      headers: { ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : undefined,
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Không kết nối được máy chủ");
  }

  let body: ApiBody<T> | null = null;
  try {
    body = (await res.json()) as ApiBody<T>;
  } catch {
    // Không phải JSON (vd. backend chưa chạy, proxy trả trang lỗi)
  }
  if (!res.ok || !body) {
    throw new ApiError(
      res.status,
      body?.error?.code ?? `HTTP_${res.status}`,
      body?.error?.message ?? "Không kết nối được máy chủ",
      body?.error?.details,
    );
  }
  return { data: body.data, meta: body.meta ?? {} };
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    return err.details?.length ? err.details.map((d) => d.message).join("; ") : err.message;
  }
  return "Đã có lỗi xảy ra";
}

export const isUnauthenticated = (err: unknown) => err instanceof ApiError && err.status === 401;
