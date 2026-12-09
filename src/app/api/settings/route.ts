import { NextRequest, NextResponse } from "next/server";
import {
  getDeviceTestDay,
  getLoggedInAccount,
  requireAuthenticatedParent,
} from "@/lib/auth";
import { getDayOfWeekFromDate } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const account = getLoggedInAccount(req);
  const liveDay = getDayOfWeekFromDate();
  const deviceTestDay = getDeviceTestDay(req);

  let liveDiscoveryEnabled = true;
  if (account) {
    const user = await prisma.parentUser.findUnique({
      where: { id: account.userId },
      select: { liveDiscoveryEnabled: true },
    });
    if (user) liveDiscoveryEnabled = user.liveDiscoveryEnabled;
  }

  return NextResponse.json({
    dailyClipLimit: 0,
    liveDiscoveryEnabled,
    testDayOverride: deviceTestDay,
    effectiveDay: deviceTestDay ?? liveDay,
    liveDay,
  });
}

export async function PUT(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login and PIN required." },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const updates: {
      liveDiscoveryEnabled?: boolean;
      pinCode?: string;
    } = {};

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

    const updated = await prisma.parentUser.update({
      where: { id: auth.user.id },
      data: updates,
    });

    const liveDay = getDayOfWeekFromDate();
    const deviceTestDay = getDeviceTestDay(req);
    return NextResponse.json({
      dailyClipLimit: 0,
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
