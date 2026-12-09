import { NextRequest, NextResponse } from "next/server";
import { ACCOUNT_COOKIE_NAME, PIN_COOKIE_NAME } from "@/lib/auth";

export async function POST(req: NextRequest) {
  let mode = "signout";
  try {
    const body = await req.json();
    if (body?.mode === "lock") mode = "lock";
  } catch {
    // default signout
  }

  const res = NextResponse.json({
    authenticated: mode === "lock",
    pinUnlocked: false,
  });

  // Always lock PIN; only clear account session on full sign out
  res.cookies.delete(PIN_COOKIE_NAME);
  if (mode !== "lock") {
    res.cookies.delete(ACCOUNT_COOKIE_NAME);
  }
  return res;
}
