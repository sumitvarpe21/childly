import { NextRequest, NextResponse } from "next/server";
import {
  createParentSessionToken,
  getParentSettings,
  isParentAuthorized,
  PARENT_COOKIE_NAME,
} from "@/lib/auth";

export async function GET(req: NextRequest) {
  const authorized = await isParentAuthorized(req);
  return NextResponse.json({ authorized });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const pin = String(body?.pin ?? "").trim();

    if (!/^\d{4,6}$/.test(pin)) {
      return NextResponse.json(
        { error: "Parent PIN must be 4 to 6 digits." },
        { status: 400 }
      );
    }

    const settings = await getParentSettings();
    if (pin !== settings.pinCode) {
      return NextResponse.json(
        { error: "Incorrect Parent PIN." },
        { status: 401 }
      );
    }

    const token = createParentSessionToken();
    const res = NextResponse.json({ authorized: true });
    res.cookies.set(PARENT_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8, // 8 hours
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Invalid request payload." },
      { status: 400 }
    );
  }
}
