import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { getConfig } from "./config.js";
import { ApiError } from "./http.js";
import { isRevoked } from "./services/sessions.js";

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
  // jti định danh từng phiên để đăng xuất thu hồi đúng token đó, không ảnh hưởng phiên ở quầy khác.
  return jwt.sign(user, getConfig().jwtSecret, { expiresIn: TOKEN_TTL_SECONDS, jwtid: randomUUID() });
}

export function readToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  return req.cookies?.[AUTH_COOKIE] ?? (header?.startsWith("Bearer ") ? header.slice(7) : undefined);
}

export interface VerifiedToken {
  user: AuthUser;
  jti: string;
  expiresAt: Date;
}

/** Token hợp lệ về chữ ký và hạn dùng; null nếu không. Chưa kiểm tra thu hồi. */
export function verifyToken(token: string): VerifiedToken | null {
  try {
    const p = jwt.verify(token, getConfig().jwtSecret, { algorithms: ["HS256"] }) as jwt.JwtPayload & AuthUser;
    // Token cấp trước khi có jti thì không thu hồi được → coi như hết hạn, đăng nhập lại một lần.
    if (!p.jti || !p.exp) return null;
    return {
      user: { id: p.id, username: p.username, fullName: p.fullName, role: p.role },
      jti: p.jti,
      expiresAt: new Date(p.exp * 1000),
    };
  } catch {
    return null;
  }
}

export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return next(new ApiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập"));
  const verified = verifyToken(token);
  try {
    if (!verified || (await isRevoked(verified.jti))) {
      return next(new ApiError(401, "UNAUTHENTICATED", "Phiên đăng nhập hết hạn, vui lòng đăng nhập lại"));
    }
  } catch (err) {
    return next(err); // không kiểm tra được thu hồi → từ chối (500), không cho qua
  }
  req.user = verified.user;
  next();
}

// Luôn dùng sau authenticate. Lỗi số 1 trong server.js cũ: POST /api/orders không gọi authorize().
export function authorize(...roles: readonly Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new ApiError(401, "UNAUTHENTICATED", "Vui lòng đăng nhập"));
    if (!roles.includes(req.user.role)) return next(new ApiError(403, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này"));
    next();
  };
}
