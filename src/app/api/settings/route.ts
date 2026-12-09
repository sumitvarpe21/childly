import { NextRequest, NextResponse } from "next/server";
import { getParentSettings, isParentAuthorized } from "@/lib/auth";
import { DAYS_OF_WEEK, getDayOfWeekFromDate } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const settings = await getParentSettings();
  const liveDay = getDayOfWeekFromDate();
  return NextResponse.json({
    dailyClipLimit: settings.dailyClipLimit,
    liveDiscoveryEnabled: settings.liveDiscoveryEnabled,
    testDayOverride: settings.testDayOverride,
    effectiveDay: settings.testDayOverride ?? liveDay,
    liveDay,
  });
}

export async function PUT(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const updates: {
      dailyClipLimit?: number;
      liveDiscoveryEnabled?: boolean;
      testDayOverride?: string | null;
      pinCode?: string;
    } = {};

    if (body.dailyClipLimit !== undefined) {
      const limit = Number(body.dailyClipLimit);
      if (!Number.isInteger(limit) || limit < 0 || limit > 500) {
        return NextResponse.json(
          { error: "Daily clip limit must be 0 (unlimited) or up to 500." },
          { status: 400 }
        );
      }
      updates.dailyClipLimit = limit;
    }

    if (body.liveDiscoveryEnabled !== undefined) {
      updates.liveDiscoveryEnabled = Boolean(body.liveDiscoveryEnabled);
    }

    if (body.testDayOverride !== undefined) {
      if (body.testDayOverride === null || body.testDayOverride === "") {
        updates.testDayOverride = null;
      } else {
        const day = String(body.testDayOverride).toUpperCase();
        if (!DAYS_OF_WEEK.includes(day as (typeof DAYS_OF_WEEK)[number])) {
          return NextResponse.json(
            { error: "Invalid day of week." },
            { status: 400 }
          );
        }
        updates.testDayOverride = day;
      }
    }

    if (body.newPinCode !== undefined && body.newPinCode !== "") {
      const newPin = String(body.newPinCode).trim();
      if (!/^\d{4,6}$/.test(newPin)) {
        return NextResponse.json(
          { error: "New Parent PIN must be 4 to 6 digits." },
          { status: 400 }
        );
      }
      updates.pinCode = newPin;
    }

    const updated = await prisma.parentSettings.update({
      where: { id: 1 },
      data: updates,
    });

    const liveDay = getDayOfWeekFromDate();
    return NextResponse.json({
      dailyClipLimit: updated.dailyClipLimit,
      liveDiscoveryEnabled: updated.liveDiscoveryEnabled,
      testDayOverride: updated.testDayOverride,
      effectiveDay: updated.testDayOverride ?? liveDay,
      liveDay,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update settings." },
      { status: 400 }
    );
  }
}
