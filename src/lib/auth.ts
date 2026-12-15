import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { DAYS_OF_WEEK, DayOfWeek, LANGUAGES } from "./constants";
import { prisma } from "./prisma";
import { runChildlySeed } from "./seed-data";

export const ACCOUNT_COOKIE_NAME = "childly_account_session";
export const PIN_COOKIE_NAME = "childly_parent_pin_session";
export const DEVICE_TEST_DAY_COOKIE = "childly_test_day";
export const RECENT_SEEN_COOKIE = "childly_recent_seen";
export const DEMO_PREFS_COOKIE = "childly_demo_prefs";

export interface DemoPrefs {
  name: string;
  email: string;
  childAgeGroup: string;
  allowedLanguages: string[];
  trustedChannelsOnly: boolean;
  dailyMinutesLimit: number;
}

export function parseDemoPrefsCookie(raw: string | undefined): DemoPrefs | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DemoPrefs>;
    const name = String(parsed.name ?? "").trim();
    if (!name) return null;
    const langs = Array.isArray(parsed.allowedLanguages)
      ? parsed.allowedLanguages
          .map((l) => String(l).toUpperCase())
          .filter((l) => LANGUAGES.includes(l as (typeof LANGUAGES)[number]))
      : [];
    const mins = Math.floor(Number(parsed.dailyMinutesLimit ?? 0));
    return {
      name: name.slice(0, 80),
      email: String(parsed.email ?? "").trim().toLowerCase(),
      childAgeGroup: String(parsed.childAgeGroup ?? "").trim().slice(0, 20),
      allowedLanguages:
        langs.length > 0 ? langs : ["MARATHI", "HINDI", "ENGLISH"],
      trustedChannelsOnly: Boolean(parsed.trustedChannelsOnly),
      dailyMinutesLimit:
        Number.isFinite(mins) && mins >= 0 && mins <= 240 ? mins : 0,
    };
  } catch {
    return null;
  }
}

function getSecret(): string {
  return process.env.CHILDLY_SESSION_SECRET || "childly-local-dev-secret";
}

export function signPayload(payloadObj: Record<string, unknown>): string {
  const b64 = Buffer.from(JSON.stringify(payloadObj), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(b64)
    .digest("base64url");
  return `${b64}.${sig}`;
}

export function verifySignedPayload<T>(token: string | undefined): T | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(b64)
    .digest("base64url");
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    return JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const stored = Buffer.from(keyHex, "hex");
    return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
  } catch {
    return false;
  }
}

export interface AccountSessionPayload {
  userId: string;
  email: string;
  name: string;
  iat: number;
}

export interface PinSessionPayload {
  userId: string;
  iat: number;
}

export function createAccountSessionToken(user: {
  id: string;
  email: string;
  name: string;
}): string {
  return signPayload({
    userId: user.id,
    email: user.email,
    name: user.name,
    iat: Date.now(),
  });
}

export function createPinSessionToken(userId: string): string {
  return signPayload({
    userId,
    iat: Date.now(),
  });
}

export function getLoggedInAccount(
  req: NextRequest
): AccountSessionPayload | null {
  const token = req.cookies.get(ACCOUNT_COOKIE_NAME)?.value;
  const payload = verifySignedPayload<AccountSessionPayload>(token);
  if (!payload?.userId) return null;
  return payload;
}

export async function getLoggedInAccountFromCookies(): Promise<AccountSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ACCOUNT_COOKIE_NAME)?.value;
  const payload = verifySignedPayload<AccountSessionPayload>(token);
  if (!payload?.userId) return null;
  return payload;
}

export async function getDeviceTestDayFromCookies(): Promise<DayOfWeek | null> {
  const cookieStore = await cookies();
  const val = cookieStore.get(DEVICE_TEST_DAY_COOKIE)?.value?.toUpperCase();
  if (val && DAYS_OF_WEEK.includes(val as DayOfWeek)) {
    return val as DayOfWeek;
  }
  return null;
}

export async function getRecentSeenFromCookies(): Promise<Set<string>> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(RECENT_SEEN_COOKIE)?.value ?? "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

export function getDemoPrefsFromRequest(req: NextRequest): DemoPrefs | null {
  return parseDemoPrefsCookie(req.cookies.get(DEMO_PREFS_COOKIE)?.value);
}

export async function getDemoPrefsFromCookies(): Promise<DemoPrefs | null> {
  const cookieStore = await cookies();
  return parseDemoPrefsCookie(cookieStore.get(DEMO_PREFS_COOKIE)?.value);
}

export function isPinUnlockedForUser(
  req: NextRequest,
  userId: string
): boolean {
  const token = req.cookies.get(PIN_COOKIE_NAME)?.value;
  const payload = verifySignedPayload<PinSessionPayload>(token);
  return payload?.userId === userId;
}

/**
 * Requires a logged-in Parent account AND an unlocked Parent PIN session.
 * Returns the ParentUser record, or null if not logged in / PIN locked.
 */
export async function requireAuthenticatedParent(req: NextRequest) {
  const account = getLoggedInAccount(req);
  if (!account) return { status: "UNAUTHENTICATED" as const, user: null };

  const user = await prisma.parentUser.findUnique({
    where: { id: account.userId },
  });
  if (!user) return { status: "UNAUTHENTICATED" as const, user: null };

  if (!isPinUnlockedForUser(req, user.id)) {
    return { status: "PIN_LOCKED" as const, user };
  }

  return { status: "AUTHORIZED" as const, user };
}

let seedInitPromise: Promise<void> | null = null;

export async function ensurePublicDefaultSeeded() {
  const existing = await prisma.weeklySchedule.count({
    where: { parentId: null },
  });
  if (existing > 0) return;

  if (!seedInitPromise) {
    seedInitPromise = runChildlySeed(prisma, false).finally(() => {
      seedInitPromise = null;
    });
  }
  return seedInitPromise;
}

export function getDeviceTestDay(req: NextRequest): DayOfWeek | null {
  const param = req.nextUrl.searchParams.get("testDay")?.toUpperCase();
  if (param && DAYS_OF_WEEK.includes(param as DayOfWeek)) {
    return param as DayOfWeek;
  }
  const cookieVal = req.cookies.get(DEVICE_TEST_DAY_COOKIE)?.value?.toUpperCase();
  if (cookieVal && DAYS_OF_WEEK.includes(cookieVal as DayOfWeek)) {
    return cookieVal as DayOfWeek;
  }
  return null;
}
