import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { getConfig } from "./config.js";
import { ApiError } from "./http.js";

export type Role = "cashier" | "manager" | "admin" | "barista";

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  role: Role;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: AuthUser;
  }
}

export const AUTH_COOKIE = "cp_token";
export const TOKEN_TTL_SECONDS = 12 * 60 * 60; // một ca làm

// Phân quyền theo sơ đồ use case: Chủ quán ⊃ Quản lý ⊃ Thu ngân; Pha chế tách riêng.
export const ROLES = {
  SELLERS: ["cashier", "manager", "admin"],
  MANAGERS: ["manager", "admin"],
  ADMIN: ["admin"],
  BAR: ["barista"],
} as const satisfies Record<string, readonly Role[]>;

export function signToken(user: AuthUser): string {
  return jwt.sign(user, getConfig().jwtSecret, { expiresIn: TOKEN_TTL_SECONDS });
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  const token = req.cookies?.[AUTH_COOKIE] ?? (header?.startsWith("Bearer ") ? header.slice(7) : undefined);
  if (!token) return next(new ApiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập"));
  try {
    const payload = jwt.verify(token, getConfig().jwtSecret) as AuthUser;
    req.user = { id: payload.id, username: payload.username, fullName: payload.fullName, role: payload.role };
    next();
  } catch {
    next(new ApiError(401, "UNAUTHENTICATED", "Phiên đăng nhập hết hạn, vui lòng đăng nhập lại"));
  }
}

// Luôn dùng sau authenticate. Lỗi số 1 trong server.js cũ: POST /api/orders không gọi authorize().
export function authorize(...roles: readonly Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập"));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này"));
    next();
  };
}
