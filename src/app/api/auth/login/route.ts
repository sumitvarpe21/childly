import { NextRequest, NextResponse } from "next/server";
import {
  ACCOUNT_COOKIE_NAME,
  createAccountSessionToken,
  createPinSessionToken,
  PIN_COOKIE_NAME,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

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

    const user = await prisma.parentUser.findUnique({ where: { email } });
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const accountToken = createAccountSessionToken(user);
    const pinToken = createPinSessionToken(user.id);

    const res = NextResponse.json({
      authenticated: true,
      pinUnlocked: true,
      user: { id: user.id, name: user.name, email: user.email },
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
