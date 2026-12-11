import { NextRequest, NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  createAccountSessionToken,
  createPinSessionToken,
  hashPassword,
  PIN_COOKIE_NAME,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { buildStarterSeedData } from "@/lib/seed-data";

export async function POST(req: NextRequest) {
  try {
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

    const starter = buildStarterSeedData();
    const passwordHash = hashPassword(password);

    const createParentAtomic = () =>
      prisma.parentUser.create({
        data: {
          name,
          email,
          passwordHash,
          pinCode,
          liveDiscoveryEnabled: true,
          schedules: {
            createMany: { data: starter.schedules },
          },
          videos: {
            createMany: { data: starter.videos },
          },
          blockRules: {
            createMany: { data: starter.blockRules },
          },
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
      // Retry once on transient PgBouncer / pool contention error
      if (code === "P2024" || code === "P1001" || code === "P2028") {
        user = await createParentAtomic();
      } else {
        throw err;
      }
    }

    const accountToken = createAccountSessionToken(user);
    const pinToken = createPinSessionToken(user.id);

    const res = NextResponse.json(
      {
        authenticated: true,
        pinUnlocked: true,
        user: { id: user.id, name: user.name, email: user.email },
      },
      { status: 201 }
    );

    res.cookies.set(ACCOUNT_COOKIE_NAME, accountToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30, // 30 days on parent's device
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
