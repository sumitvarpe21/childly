import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { runChildlySeed } from "./seed-data";

export const PARENT_COOKIE_NAME = "childly_parent_session";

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
let hasVerifiedSeed = false;

/**
 * Automatically seeds a fresh production database (e.g. newly deployed Vercel Postgres)
 * on first request if no weekly schedules exist yet.
 */
export async function ensureDatabaseSeeded() {
  if (hasVerifiedSeed) return;
  if (seedInitPromise) {
    return seedInitPromise;
  }
  const scheduleCount = await prisma.weeklySchedule.count();
  if (scheduleCount > 0) {
    hasVerifiedSeed = true;
    return;
  }

  seedInitPromise = runChildlySeed(prisma, false)
    .then(() => {
      hasVerifiedSeed = true;
    })
    .finally(() => {
      seedInitPromise = null;
    });
  return seedInitPromise;
}

export async function getParentSettings() {
  await ensureDatabaseSeeded();
  let settings = await prisma.parentSettings.findUnique({ where: { id: 1 } });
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
