import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
import { DAYS_OF_WEEK, LANGUAGES, parseJsonStringArray } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login required to view schedules." },
      { status: 401 }
    );
  }

  const rows = await prisma.weeklySchedule.findMany({
    where: { parentId: auth.user.id },
  });
  const byDay = new Map(rows.map((r) => [r.dayOfWeek, r]));

  const ordered = DAYS_OF_WEEK.map((day) => {
    const row = byDay.get(day);
    return row
      ? {
          id: row.id,
          dayOfWeek: row.dayOfWeek,
          themes: parseJsonStringArray(row.themes),
          allowedLanguages: parseJsonStringArray(row.allowedLanguages),
          allowedPlatforms: parseJsonStringArray(row.allowedPlatforms),
          dailyClipLimitOverride: row.dailyClipLimitOverride,
          description: row.description ?? "",
        }
      : {
          id: day,
          dayOfWeek: day,
          themes: [],
          allowedLanguages: [],
          allowedPlatforms: [],
          dailyClipLimitOverride: null,
          description: "",
        };
  });

  return NextResponse.json({ schedules: ordered });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login and PIN required." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const rawLangs = Array.isArray(body?.allowedLanguages)
      ? body.allowedLanguages.map((x: unknown) => String(x).toUpperCase())
      : [];
    const validLangs = rawLangs.filter((l: string) =>
      LANGUAGES.includes(l as (typeof LANGUAGES)[number])
    );

    if (validLangs.length === 0) {
      return NextResponse.json(
        { error: "Select at least one language (Marathi, Hindi, or English)." },
        { status: 400 }
      );
    }

    await prisma.weeklySchedule.updateMany({
      where: { parentId: auth.user.id },
      data: { allowedLanguages: JSON.stringify(validLangs) },
    });

    const rows = await prisma.weeklySchedule.findMany({
      where: { parentId: auth.user.id },
    });
    const byDay = new Map(rows.map((r) => [r.dayOfWeek, r]));
    const ordered = DAYS_OF_WEEK.map((day) => {
      const row = byDay.get(day);
      return row
        ? {
            id: row.id,
            dayOfWeek: row.dayOfWeek,
            themes: parseJsonStringArray(row.themes),
            allowedLanguages: parseJsonStringArray(row.allowedLanguages),
            allowedPlatforms: parseJsonStringArray(row.allowedPlatforms),
            dailyClipLimitOverride: row.dailyClipLimitOverride,
            description: row.description ?? "",
          }
        : {
            id: day,
            dayOfWeek: day,
            themes: [],
            allowedLanguages: validLangs,
            allowedPlatforms: ["YOUTUBE"],
            dailyClipLimitOverride: null,
            description: "",
          };
    });

    return NextResponse.json({ schedules: ordered });
  } catch {
    return NextResponse.json(
      { error: "Failed to apply language preferences." },
      { status: 400 }
    );
  }
}
