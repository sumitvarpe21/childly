import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createAdminSessionToken,
  isAdminAuthenticated,
  isAdminConfigured,
  verifyAdminPassword,
} from "@/lib/admin-auth";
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
  return NextResponse.json({
    configured: isAdminConfigured(),
    authenticated: isAdminAuthenticated(req),
  });
}

export async function POST(req: NextRequest) {
  if (!isAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Admin login is not configured. Set CHILDLY_ADMIN_PASSWORD (min 6 characters) in your environment variables.",
      },
      { status: 503 }
    );
  }

  const ip = getClientIp(req);
  const rateKeys = [
    { key: `admin-ip:${ip}`, config: RATE_LIMIT_CONFIGS.ADMIN_AUTH },
  ];

  const preCheck = await checkRateLimit(rateKeys);
  if (!preCheck.allowed) {
    return NextResponse.json(
      {
        error: formatRetryAfterMessage(
          preCheck.retryAfterSeconds,
          "failed admin passcode attempts"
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
    const password = String(body?.password ?? "");

    if (!verifyAdminPassword(password)) {
      const failResult = await recordRateLimitAttempt(rateKeys);
      if (!failResult.allowed) {
        return NextResponse.json(
          {
            error: formatRetryAfterMessage(
              failResult.retryAfterSeconds,
              "failed admin passcode attempts"
            ),
          },
          {
            status: 429,
            headers: { "Retry-After": String(failResult.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid admin passcode." },
        { status: 401 }
      );
    }

    await clearRateLimits([`admin-ip:${ip}`]);

    const token = createAdminSessionToken();
    const res = NextResponse.json({ authenticated: true });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Invalid admin login request." },
      { status: 400 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ authenticated: false });
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return res;
}
