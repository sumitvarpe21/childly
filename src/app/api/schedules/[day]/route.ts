import { NextRequest, NextResponse } from "next/server";
import { isParentAuthorized } from "@/lib/auth";
import { DAYS_OF_WEEK, parseJsonStringArray } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ day: string }> }
) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const { day: rawDay } = await context.params;
  const day = rawDay.toUpperCase();
  if (!DAYS_OF_WEEK.includes(day as (typeof DAYS_OF_WEEK)[number])) {
    return NextResponse.json({ error: "Invalid day of week." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const themes = Array.isArray(body.themes)
      ? body.themes.map((t: unknown) => String(t).trim()).filter(Boolean)
      : [];
    const allowedLanguages = Array.isArray(body.allowedLanguages)
      ? body.allowedLanguages.map((l: unknown) => String(l).trim().toUpperCase()).filter(Boolean)
      : [];
    const allowedPlatforms = Array.isArray(body.allowedPlatforms)
      ? body.allowedPlatforms.map((p: unknown) => String(p).trim().toUpperCase()).filter(Boolean)
      : [];

    const dailyClipLimitOverride =
      body.dailyClipLimitOverride === null || body.dailyClipLimitOverride === ""
        ? null
        : Number(body.dailyClipLimitOverride);

    if (
      dailyClipLimitOverride !== null &&
      (!Number.isInteger(dailyClipLimitOverride) ||
        dailyClipLimitOverride < 1 ||
        dailyClipLimitOverride > 50)
    ) {
      return NextResponse.json(
        { error: "Day clip limit override must be between 1 and 50." },
        { status: 400 }
      );
    }

    const description =
      body.description !== undefined ? String(body.description).trim() : undefined;

    const updated = await prisma.weeklySchedule.upsert({
      where: { dayOfWeek: day },
      update: {
        themes: JSON.stringify(themes),
        allowedLanguages: JSON.stringify(allowedLanguages),
        allowedPlatforms: JSON.stringify(allowedPlatforms),
        dailyClipLimitOverride,
        ...(description !== undefined ? { description } : {}),
      },
      create: {
        dayOfWeek: day,
        themes: JSON.stringify(themes),
        allowedLanguages: JSON.stringify(allowedLanguages),
        allowedPlatforms: JSON.stringify(allowedPlatforms),
        dailyClipLimitOverride,
        description: description ?? "",
      },
    });

    return NextResponse.json({
      schedule: {
        id: updated.id,
        dayOfWeek: updated.dayOfWeek,
        themes: parseJsonStringArray(updated.themes),
        allowedLanguages: parseJsonStringArray(updated.allowedLanguages),
        allowedPlatforms: parseJsonStringArray(updated.allowedPlatforms),
        dailyClipLimitOverride: updated.dailyClipLimitOverride,
        description: updated.description ?? "",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update weekly schedule." },
      { status: 400 }
    );
  }
}
