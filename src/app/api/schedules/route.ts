import { NextResponse } from "next/server";
import { DAYS_OF_WEEK, parseJsonStringArray } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const rows = await prisma.weeklySchedule.findMany();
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
