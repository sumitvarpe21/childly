import { NextRequest, NextResponse } from "next/server";
import {
  createPinSessionToken,
  getLoggedInAccount,
  isPinUnlockedForUser,
  PIN_COOKIE_NAME,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  clearRateLimits,
  formatRetryAfterMessage,
  getClientIp,
  RATE_LIMIT_CONFIGS,
  recordRateLimitAttempt,
} from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const account = getLoggedInAccount(req);
  if (!account) {
    return NextResponse.json({
      authenticated: false,
      pinUnlocked: false,
      user: null,
    });
  }

  const user = await prisma.parentUser.findUnique({
    where: { id: account.userId },
    select: { id: true, name: true, email: true, emailVerified: true },
  });

  if (!user) {
    return NextResponse.json({
      authenticated: false,
      pinUnlocked: false,
      user: null,
    });
  }

  return NextResponse.json({
    authenticated: true,
    pinUnlocked: isPinUnlockedForUser(req, user.id),
    user,
  });
}

export async function POST(req: NextRequest) {
  const account = getLoggedInAccount(req);
  if (!account) {
    return NextResponse.json(
      { error: "Please log in to your Parent account first." },
      { status: 401 }
    );
  }

  const ip = getClientIp(req);
  const rateKeys = [
    { key: `pin-user:${account.userId}`, config: RATE_LIMIT_CONFIGS.PIN_VERIFY },
    { key: `pin-ip:${ip}`, config: RATE_LIMIT_CONFIGS.PIN_VERIFY },
  ];

  const preCheck = await checkRateLimit(rateKeys);
  if (!preCheck.allowed) {
    return NextResponse.json(
      {
        error: formatRetryAfterMessage(
          preCheck.retryAfterSeconds,
          "incorrect PIN attempts"
        ),
      },
      {
        status: 429,
        headers: { "Retry-After": String(preCheck.retryAfterSeconds) },
      }
    );
  }

  try {
    const body = await req.json();
    const pin = String(body?.pin ?? "").trim();

    if (!/^\d{4,6}$/.test(pin)) {
      return NextResponse.json(
        { error: "Parent PIN must be 4 to 6 digits." },
        { status: 400 }
      );
    }

    const user = await prisma.parentUser.findUnique({
      where: { id: account.userId },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Account not found. Please log in again." },
        { status: 401 }
      );
    }

    if (pin !== user.pinCode) {
      const failResult = await recordRateLimitAttempt(rateKeys);
      if (!failResult.allowed) {
        return NextResponse.json(
          {
            error: formatRetryAfterMessage(
              failResult.retryAfterSeconds,
              "incorrect PIN attempts"
            ),
          },
          {
            status: 429,
            headers: { "Retry-After": String(failResult.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Incorrect Parent PIN." },
        { status: 401 }
      );
    }

    await clearRateLimits([`pin-user:${user.id}`, `pin-ip:${ip}`]);

    const pinToken = createPinSessionToken(user.id);
    const res = NextResponse.json({
      authenticated: true,
      pinUnlocked: true,
    });
    res.cookies.set(PIN_COOKIE_NAME, pinToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
