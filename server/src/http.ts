import type { ErrorRequestHandler, RequestHandler, Response } from "express";
import { ZodError } from "zod";
import { logger } from "./logger.js";

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

// Mọi response đều theo dạng { data, error, meta }.
export function ok(res: Response, data: unknown, meta?: Record<string, unknown>, status = 200) {
  res.status(status).json({ data, error: null, meta: meta ?? {} });
}

export const notFound: RequestHandler = (_req, _res, next) => next(new ApiError(404, "NOT_FOUND", "Không tìm thấy"));

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    res.status(400).json({
      data: null,
      error: {
        code: "VALIDATION_ERROR",
        message: "Dữ liệu không hợp lệ",
        details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
      },
    });
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.status).json({ data: null, error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  // Lỗi vi phạm ràng buộc DB (CHECK / trigger) — lớp chặn cuối nếu validate ở app bị lọt.
  if (typeof err === "object" && err && "code" in err && ["23514", "P0001", "23502", "23503"].includes(String(err.code))) {
    res.status(400).json({ data: null, error: { code: "CONSTRAINT_VIOLATION", message: "Dữ liệu vi phạm luật bán hàng" } });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ data: null, error: { code: "BAD_JSON", message: "JSON không hợp lệ" } });
    return;
  }
  logger.error("Unhandled error", err);
  res.status(500).json({ data: null, error: { code: "INTERNAL", message: "Lỗi máy chủ" } });
};
