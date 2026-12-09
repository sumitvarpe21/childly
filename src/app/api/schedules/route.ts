import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedParent } from "@/lib/auth";
import { DAYS_OF_WEEK, parseJsonStringArray } from "@/lib/constants";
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
