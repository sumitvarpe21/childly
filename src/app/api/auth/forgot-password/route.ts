import { NextRequest, NextResponse } from "next/server";
import {
  generateVerificationCode,
  hashVerificationToken,
  isEmailDeliveryConfigured,
  sendPasswordResetCodeEmail,
} from "@/lib/email-delivery";
import { prisma } from "@/lib/prisma";
import {
  checkRateLimit,
  formatRetryAfterMessage,
  getClientIp,
  RATE_LIMIT_CONFIGS,
  recordRateLimitAttempt,
} from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    if (!isEmailDeliveryConfigured()) {
      return NextResponse.json(
        {
          error:
            "Password reset emails are not configured yet (missing RESEND_API_KEY on server). Contact the app admin to reset your password in /admin.",
          code: "EMAIL_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const email = String(body?.email ?? "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const rateKeys = [
      { key: `forgot-email:${email}`, config: RATE_LIMIT_CONFIGS.RECOVERY_EMAIL },
      { key: `forgot-ip:${ip}`, config: RATE_LIMIT_CONFIGS.RECOVERY_EMAIL },
    ];
    const preCheck = await checkRateLimit(rateKeys);
    if (!preCheck.allowed) {
      return NextResponse.json(
        {
          error: formatRetryAfterMessage(
            preCheck.retryAfterSeconds,
            "password reset requests"
          ),
        },
        {
          status: 429,
          headers: { "Retry-After": String(preCheck.retryAfterSeconds) },
        }
      );
    }
    await recordRateLimitAttempt(rateKeys);

    const user = await prisma.parentUser.findUnique({ where: { email } });
    if (user) {
      const code = generateVerificationCode();
      const tokenHash = hashVerificationToken(email, "RESET_PASSWORD", code);

      await prisma.authToken.updateMany({
        where: { email, purpose: "RESET_PASSWORD", consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await prisma.authToken.create({
        data: {
          parentId: user.id,
          email,
          purpose: "RESET_PASSWORD",
          tokenHash,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });

      const sendRes = await sendPasswordResetCodeEmail({
        to: email,
        name: user.name,
        code,
      });
      if (!sendRes.ok) {
        return NextResponse.json(
          { error: sendRes.error || "Could not send reset email." },
          { status: 502 }
        );
      }
    }

    return NextResponse.json({
      sent: true,
      message:
        "If an account exists for that email, a 6-digit password reset code has been sent.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to process password reset request." },
      { status: 400 }
    );
  }
}
