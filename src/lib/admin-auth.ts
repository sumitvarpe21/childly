import crypto from "crypto";
import { NextRequest } from "next/server";
import { signPayload, verifySignedPayload } from "./auth";

export const ADMIN_COOKIE_NAME = "childly_admin_session";
export const ADMIN_SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

interface AdminSessionPayload {
  role: "ADMIN";
  iat: number;
  exp: number;
}

export function getConfiguredAdminPassword(): string {
  return (process.env.CHILDLY_ADMIN_PASSWORD ?? "").trim();
}

export function isAdminConfigured(): boolean {
  return getConfiguredAdminPassword().length >= 6;
}

export function verifyAdminPassword(
  candidate: string,
  configuredPassword: string = getConfiguredAdminPassword()
): boolean {
  const expected = configuredPassword.trim();
  if (expected.length < 6 || !candidate) return false;
  const a = crypto.createHash("sha256").update(candidate, "utf8").digest();
  const b = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

export function createAdminSessionToken(nowMs: number = Date.now()): string {
  return signPayload({
    role: "ADMIN",
    iat: nowMs,
    exp: nowMs + ADMIN_SESSION_TTL_MS,
  });
}

export function verifyAdminSessionToken(
  token: string | undefined,
  nowMs: number = Date.now()
): boolean {
  if (!isAdminConfigured()) return false;
  const payload = verifySignedPayload<AdminSessionPayload>(token);
  if (!payload || payload.role !== "ADMIN") return false;
  return typeof payload.exp === "number" && payload.exp > nowMs;
}

export function isAdminAuthenticated(req: NextRequest): boolean {
  const token = req.cookies.get(ADMIN_COOKIE_NAME)?.value;
  return verifyAdminSessionToken(token);
}
