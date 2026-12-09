import { NextResponse } from "next/server";
import { PARENT_COOKIE_NAME } from "@/lib/auth";

export async function POST() {
  const res = NextResponse.json({ authorized: false });
  res.cookies.delete(PARENT_COOKIE_NAME);
  return res;
}
