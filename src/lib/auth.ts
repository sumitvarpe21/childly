import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { DAYS_OF_WEEK, DayOfWeek } from "./constants";
import { prisma } from "./prisma";
import { runChildlySeed } from "./seed-data";

export const PARENT_COOKIE_NAME = "childly_parent_session";
export const DEVICE_TEST_DAY_COOKIE = "childly_test_day";

function getSecret(): string {
  return process.env.CHILDLY_SESSION_SECRET || "childly-local-dev-secret";
}

function signToken(payload: string): string {
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

function verifyToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(payload)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function createParentSessionToken(): string {
  const issuedAt = Date.now().toString();
  return signToken(`parent:${issuedAt}`);
}

let seedInitPromise: Promise<void> | null = null;

/**
 * Automatically seeds a fresh production database ONLY when settings row does not exist yet.
 * Zero extra DB queries once initialized!
 */
export async function ensureDatabaseSeeded() {
  if (seedInitPromise) return seedInitPromise;
  seedInitPromise = runChildlySeed(prisma, false).finally(() => {
    seedInitPromise = null;
  });
  return seedInitPromise;
}

export async function getParentSettings() {
  let settings = await prisma.parentSettings.findUnique({ where: { id: 1 } });
  if (!settings) {
    await ensureDatabaseSeeded();
    settings = await prisma.parentSettings.findUnique({ where: { id: 1 } });
  }
  if (!settings) {
    settings = await prisma.parentSettings.create({
      data: {
        id: 1,
        pinCode: "1234",
        dailyClipLimit: 0,
        liveDiscoveryEnabled: true,
      },
    });
  }
  return settings;
}

/**
 * Reads per-device Test-Day Simulator override from query param or browser cookie.
 * Never persisted globally in the DB, so changing day on one device never affects others.
 */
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

export async function isParentAuthorized(req?: NextRequest): Promise<boolean> {
  if (req) {
    const cookieVal = req.cookies.get(PARENT_COOKIE_NAME)?.value;
    if (verifyToken(cookieVal)) return true;

    const headerPin = req.headers.get("x-parent-pin");
    if (headerPin) {
      const settings = await getParentSettings();
      if (headerPin === settings.pinCode) return true;
    }
    return false;
  }

  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(PARENT_COOKIE_NAME)?.value;
  return verifyToken(cookieVal);
}
