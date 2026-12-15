import { NextRequest, NextResponse } from "next/server";
import { DEMO_PREFS_COOKIE, DemoPrefs } from "@/lib/auth";
import { LANGUAGES } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { MAX_SCREEN_TIME_MINUTES } from "@/lib/screen-time";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parentName = String(body?.parentName ?? "").trim();
    const email = String(body?.email ?? "").trim().toLowerCase();
    const childAgeGroup = String(body?.childAgeGroup ?? "").trim().slice(0, 20);

    if (!parentName || parentName.length < 2) {
      return NextResponse.json(
        { error: "Please enter your name (at least 2 characters)." },
        { status: 400 }
      );
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Please enter a valid email address or leave it blank." },
        { status: 400 }
      );
    }

    const rawLangs = Array.isArray(body?.allowedLanguages)
      ? body.allowedLanguages.map((x: unknown) => String(x).toUpperCase())
      : ["MARATHI", "HINDI", "ENGLISH"];
    const validLangs = rawLangs.filter((l: string) =>
      LANGUAGES.includes(l as (typeof LANGUAGES)[number])
    );
    const allowedLanguages =
      validLangs.length > 0 ? validLangs : ["MARATHI", "HINDI", "ENGLISH"];

    const trustedChannelsOnly = Boolean(body?.trustedChannelsOnly);
    const rawMins = Math.floor(Number(body?.dailyMinutesLimit ?? 0));
    const dailyMinutesLimit =
      Number.isFinite(rawMins) && rawMins >= 0 && rawMins <= MAX_SCREEN_TIME_MINUTES
        ? rawMins
        : 0;

    await prisma.demoParentLead.create({
      data: {
        parentName: parentName.slice(0, 100),
        email,
        childAgeGroup,
        allowedLanguages: JSON.stringify(allowedLanguages),
        trustedChannelsOnly,
        dailyMinutesLimit,
      },
    });

    const prefs: DemoPrefs = {
      name: parentName.slice(0, 80),
      email,
      childAgeGroup,
      allowedLanguages,
      trustedChannelsOnly,
      dailyMinutesLimit,
    };

    const res = NextResponse.json({ saved: true, prefs }, { status: 201 });
    res.cookies.set(DEMO_PREFS_COOKIE, JSON.stringify(prefs), {
      httpOnly: false,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Could not save demo setup. Please try again." },
      { status: 400 }
    );
  }
}
