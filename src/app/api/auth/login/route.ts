import { NextRequest, NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  createAccountSessionToken,
  createPinSessionToken,
  PIN_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";
import {
  generateVerificationCode,
  hashVerificationToken,
  isEmailDeliveryConfigured,
  sendVerificationCodeEmail,
} from "@/lib/email-delivery";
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
    const password = String(body?.password ?? "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const rateKeys = [
      { key: `login-ip:${ip}`, config: RATE_LIMIT_CONFIGS.LOGIN_IP },
      { key: `login-email:${email}`, config: RATE_LIMIT_CONFIGS.LOGIN_EMAIL },
    ];

    const preCheck = await checkRateLimit(rateKeys);
    if (!preCheck.allowed) {
      return NextResponse.json(
        {
          error: formatRetryAfterMessage(
            preCheck.retryAfterSeconds,
            "failed login attempts"
          ),
        },
        {
          status: 429,
          headers: { "Retry-After": String(preCheck.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.parentUser.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      const failResult = await recordRateLimitAttempt(rateKeys);
      if (!failResult.allowed) {
        return NextResponse.json(
          {
            error: formatRetryAfterMessage(
              failResult.retryAfterSeconds,
              "failed login attempts"
            ),
          },
          {
            status: 429,
            headers: { "Retry-After": String(failResult.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    await clearRateLimits([`login-email:${email}`]);

    const emailConfigured = isEmailDeliveryConfigured();
    if (emailConfigured && !user.emailVerified) {
      // Send a fresh 6-digit verification code so the parent can verify immediately
      const code = generateVerificationCode();
      const tokenHash = hashVerificationToken(user.email, "VERIFY_EMAIL", code);
      await prisma.authToken.updateMany({
        where: {
          email: user.email,
          purpose: "VERIFY_EMAIL",
          consumedAt: null,
        },
        data: { consumedAt: new Date() },
      });
      await prisma.authToken.create({
        data: {
          parentId: user.id,
          email: user.email,
          purpose: "VERIFY_EMAIL",
          tokenHash,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      await sendVerificationCodeEmail({
        to: user.email,
        name: user.name,
        code,
      });

      return NextResponse.json(
        {
          error:
            "Please verify your email address first. We sent a 6-digit verification code to your email.",
          code: "EMAIL_NOT_VERIFIED",
          email: user.email,
        },
        { status: 403 }
      );
    }

    const accountToken = createAccountSessionToken(user);
    const pinToken = createPinSessionToken(user.id);

    const res = NextResponse.json({
      authenticated: true,
      pinUnlocked: true,
      emailVerified: user.emailVerified,
      emailDeliveryConfigured: emailConfigured,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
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
      { error: "Invalid login request." },
      { status: 400 }
    );
  }
}
