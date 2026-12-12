import { NextRequest, NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  createAccountSessionToken,
  createPinSessionToken,
  hashPassword,
  PIN_COOKIE_NAME,
} from "@/lib/auth";
import { verifyVerificationTokenHash } from "@/lib/email-delivery";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  clearRateLimits,
  formatRetryAfterMessage,
  getClientIp,
  RATE_LIMIT_CONFIGS,
  recordRateLimitAttempt,
} from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const code = String(body?.code ?? "").trim();
    const newPassword = String(body?.newPassword ?? "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Valid email address is required." },
        { status: 400 }
      );
    }

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { error: "Enter the 6-digit reset code sent to your email." },
        { status: 400 }
      );
    }

    if (newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const rateKeys = [
      { key: `reset-email:${email}`, config: RATE_LIMIT_CONFIGS.OTP_VERIFY },
      { key: `reset-ip:${ip}`, config: RATE_LIMIT_CONFIGS.OTP_VERIFY },
    ];
    const preCheck = await checkRateLimit(rateKeys);
    if (!preCheck.allowed) {
      return NextResponse.json(
        {
          error: formatRetryAfterMessage(
            preCheck.retryAfterSeconds,
            "reset code attempts"
          ),
        },
        {
          status: 429,
          headers: { "Retry-After": String(preCheck.retryAfterSeconds) },
        }
      );
    }

    const token = await prisma.authToken.findFirst({
      where: {
        email,
        purpose: "RESET_PASSWORD",
        consumedAt: null,
      },
      orderBy: { createdAt: "desc" },
    });

    const isValid =
      Boolean(token) &&
      token!.expiresAt.getTime() > Date.now() &&
      verifyVerificationTokenHash(
        email,
        "RESET_PASSWORD",
        code,
        token!.tokenHash
      );

    if (!isValid || !token) {
      const failResult = await recordRateLimitAttempt(rateKeys);
      if (!failResult.allowed) {
        return NextResponse.json(
          {
            error: formatRetryAfterMessage(
              failResult.retryAfterSeconds,
              "reset code attempts"
            ),
          },
          {
            status: 429,
            headers: { "Retry-After": String(failResult.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        {
          error:
            token && token.expiresAt.getTime() <= Date.now()
              ? "That reset code has expired. Request a new code."
              : "Invalid password reset code.",
        },
        { status: 400 }
      );
    }

    const user = await prisma.parentUser.findUnique({ where: { email } });
    if (!user) {
      return NextResponse.json(
        { error: "Account not found." },
        { status: 404 }
      );
    }

    const now = new Date();
    const passwordHash = hashPassword(newPassword);

    await prisma.$transaction([
      prisma.authToken.updateMany({
        where: { email, purpose: "RESET_PASSWORD", consumedAt: null },
        data: { consumedAt: now },
      }),
      prisma.parentUser.update({
        where: { id: user.id },
        data: {
          passwordHash,
          emailVerified: true,
          emailVerifiedAt: user.emailVerifiedAt ?? now,
        },
      }),
    ]);

    await clearRateLimits([
      `reset-email:${email}`,
      `reset-ip:${ip}`,
      `login-email:${email}`,
    ]);

    const accountToken = createAccountSessionToken(user);
    const pinToken = createPinSessionToken(user.id);

    const res = NextResponse.json({
      reset: true,
      authenticated: true,
      pinUnlocked: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: true,
      },
    });
    res.cookies.set(ACCOUNT_COOKIE_NAME, accountToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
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
      { error: "Could not reset password right now." },
      { status: 400 }
    );
  }
}
