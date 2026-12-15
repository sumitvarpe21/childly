import { NextRequest, NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  createAccountSessionToken,
  createPinSessionToken,
  getDemoPrefsFromRequest,
  hashPassword,
  PIN_COOKIE_NAME,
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
  formatRetryAfterMessage,
  getClientIp,
  RATE_LIMIT_CONFIGS,
  recordRateLimitAttempt,
} from "@/lib/rate-limit";
import { buildStarterSeedData } from "@/lib/seed-data";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req);
    const rateKeys = [
      { key: `register-ip:${ip}`, config: RATE_LIMIT_CONFIGS.REGISTER_IP },
    ];
    const preCheck = await checkRateLimit(rateKeys);
    if (!preCheck.allowed) {
      return NextResponse.json(
        {
          error: formatRetryAfterMessage(
            preCheck.retryAfterSeconds,
            "signup attempts"
          ),
        },
        {
          status: 429,
          headers: { "Retry-After": String(preCheck.retryAfterSeconds) },
        }
      );
    }

    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const password = String(body?.password ?? "");
    const pinCode = String(body?.pinCode ?? "1234").trim();

    if (!name || name.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    if (!/^\d{4,6}$/.test(pinCode)) {
      return NextResponse.json(
        { error: "Parent PIN must be 4 to 6 digits." },
        { status: 400 }
      );
    }

    const existing = await prisma.parentUser.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }

    await recordRateLimitAttempt(rateKeys);

    const starter = buildStarterSeedData();
    const demoPrefs = getDemoPrefsFromRequest(req);
    const schedulesToCreate =
      demoPrefs && demoPrefs.allowedLanguages.length > 0
        ? starter.schedules.map((s) => ({
            ...s,
            allowedLanguages: JSON.stringify(demoPrefs.allowedLanguages),
          }))
        : starter.schedules;
    const passwordHash = hashPassword(password);
    const defaultChannels = await prisma.trustedChannel.findMany({
      where: { parentId: null, isActive: true },
      orderBy: { createdAt: "asc" },
    });

    const createParentAtomic = () =>
      prisma.parentUser.create({
        data: {
          name,
          email,
          passwordHash,
          pinCode,
          emailVerified: false,
          liveDiscoveryEnabled: true,
          trustedChannelsOnly: demoPrefs ? demoPrefs.trustedChannelsOnly : false,
          dailyMinutesLimit: demoPrefs ? demoPrefs.dailyMinutesLimit : 0,
          schedules: {
            createMany: { data: schedulesToCreate },
          },
          videos: {
            createMany: { data: starter.videos },
          },
          blockRules: {
            createMany: { data: starter.blockRules },
          },
          ...(defaultChannels.length > 0
            ? {
                trustedChannels: {
                  createMany: {
                    data: defaultChannels.map((ch) => ({
                      channelId: ch.channelId,
                      handle: ch.handle,
                      channelTitle: ch.channelTitle,
                      channelUrl: ch.channelUrl,
                      isDefault: true,
                      isActive: true,
                    })),
                  },
                },
              }
            : {}),
        },
      });

    let user;
    try {
      user = await createParentAtomic();
    } catch (err: unknown) {
      const code =
        typeof err === "object" && err && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";
      if (code === "P2024" || code === "P1001" || code === "P2028") {
        user = await createParentAtomic();
      } else {
        throw err;
      }
    }

    const emailConfigured = isEmailDeliveryConfigured();
    let verificationSent = false;

    if (emailConfigured) {
      const code = generateVerificationCode();
      const tokenHash = hashVerificationToken(user.email, "VERIFY_EMAIL", code);
      await prisma.authToken.create({
        data: {
          parentId: user.id,
          email: user.email,
          purpose: "VERIFY_EMAIL",
          tokenHash,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
      const emailResult = await sendVerificationCodeEmail({
        to: user.email,
        name: user.name,
        code,
      });
      verificationSent = emailResult.ok;
    }

    // If email verification is actively configured & email sent, require 6-digit verification before granting dashboard session cookies
    if (emailConfigured && verificationSent) {
      return NextResponse.json(
        {
          authenticated: false,
          verificationRequired: true,
          verificationSent: true,
          emailVerified: false,
          emailDeliveryConfigured: true,
          email: user.email,
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            emailVerified: false,
          },
        },
        { status: 201 }
      );
    }

    const accountToken = createAccountSessionToken(user);
    const pinToken = createPinSessionToken(user.id);

    const res = NextResponse.json(
      {
        authenticated: true,
        pinUnlocked: true,
        verificationRequired: false,
        verificationSent: false,
        emailVerified: false,
        emailDeliveryConfigured: emailConfigured,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          emailVerified: false,
        },
      },
      { status: 201 }
    );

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
  } catch (err: unknown) {
    console.error("[api/auth/register]", err);
    const code =
      typeof err === "object" && err && "code" in err
        ? String((err as { code?: unknown }).code)
        : "";
    if (code === "P2002") {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }
    if (code === "P2024" || code === "P1001" || code === "P2028") {
      return NextResponse.json(
        { error: "Database connection timed out. Please try again." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Failed to create account. Please check your details and try again." },
      { status: 500 }
    );
  }
}
