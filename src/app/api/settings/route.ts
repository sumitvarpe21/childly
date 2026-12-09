import { NextRequest, NextResponse } from "next/server";
import {
  getDeviceTestDay,
  getParentSettings,
  isParentAuthorized,
} from "@/lib/auth";
import { getDayOfWeekFromDate } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const settings = await getParentSettings();
  const liveDay = getDayOfWeekFromDate();
  const deviceTestDay = getDeviceTestDay(req);
  return NextResponse.json({
    dailyClipLimit: settings.dailyClipLimit,
    liveDiscoveryEnabled: settings.liveDiscoveryEnabled,
    testDayOverride: deviceTestDay,
    effectiveDay: deviceTestDay ?? liveDay,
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
    const deviceTestDay = getDeviceTestDay(req);
    return NextResponse.json({
      dailyClipLimit: updated.dailyClipLimit,
      liveDiscoveryEnabled: updated.liveDiscoveryEnabled,
      testDayOverride: deviceTestDay,
      effectiveDay: deviceTestDay ?? liveDay,
      liveDay,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to update settings." },
      { status: 400 }
    );
  }
}
