import { NextRequest, NextResponse } from "next/server";
import { getLoggedInAccount } from "@/lib/auth";
import {
  generateVerificationCode,
  hashVerificationToken,
  isEmailDeliveryConfigured,
  sendVerificationCodeEmail,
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
            "Email verification delivery is not configured yet (missing RESEND_API_KEY on the server).",
          code: "EMAIL_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const account = getLoggedInAccount(req);
    const email = String(body?.email ?? account?.email ?? "")
      .trim()
      .toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    const ip = getClientIp(req);
    const rateKeys = [
      { key: `resend-email:${email}`, config: RATE_LIMIT_CONFIGS.RECOVERY_EMAIL },
      { key: `resend-ip:${ip}`, config: RATE_LIMIT_CONFIGS.RECOVERY_EMAIL },
    ];
    const preCheck = await checkRateLimit(rateKeys);
    if (!preCheck.allowed) {
      return NextResponse.json(
        {
          error: formatRetryAfterMessage(
            preCheck.retryAfterSeconds,
            "verification email requests"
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
    if (user && !user.emailVerified) {
      const code = generateVerificationCode();
      const tokenHash = hashVerificationToken(email, "VERIFY_EMAIL", code);
      await prisma.authToken.updateMany({
        where: { email, purpose: "VERIFY_EMAIL", consumedAt: null },
        data: { consumedAt: new Date() },
      });
      await prisma.authToken.create({
        data: {
          parentId: user.id,
          email,
          purpose: "VERIFY_EMAIL",
          tokenHash,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      await sendVerificationCodeEmail({ to: email, name: user.name, code });
    }

    return NextResponse.json({
      sent: true,
      message:
        "If an unverified account exists for that email, a new 6-digit verification code has been sent.",
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to resend verification email." },
      { status: 400 }
    );
  }
}
