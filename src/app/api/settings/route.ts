import { NextRequest, NextResponse } from "next/server";
import {
  getDeviceTestDay,
  getLoggedInAccount,
  requireAuthenticatedParent,
} from "@/lib/auth";
import { getDayOfWeekFromDate, getLocalDateKey } from "@/lib/constants";
import { prisma } from "@/lib/prisma";
import { MAX_SCREEN_TIME_MINUTES } from "@/lib/screen-time";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const account = getLoggedInAccount(req);
  const liveDay = getDayOfWeekFromDate();
  const deviceTestDay = getDeviceTestDay(req);

  let liveDiscoveryEnabled = true;
  let trustedChannelsOnly = false;
  let onboardingCompleted = false;
  let dailyMinutesLimit = 0;
  let dailySecondsWatched = 0;
  const todayKey = getLocalDateKey();
  if (account) {
    const user = await prisma.parentUser.findUnique({
      where: { id: account.userId },
      select: {
        liveDiscoveryEnabled: true,
        trustedChannelsOnly: true,
        onboardingCompleted: true,
        dailyMinutesLimit: true,
        dailyWatchDate: true,
        dailySecondsWatched: true,
      },
    });
    if (user) {
      liveDiscoveryEnabled = user.liveDiscoveryEnabled;
      trustedChannelsOnly = user.trustedChannelsOnly;
      onboardingCompleted = user.onboardingCompleted;
      dailyMinutesLimit = user.dailyMinutesLimit;
      dailySecondsWatched =
        user.dailyWatchDate === todayKey ? user.dailySecondsWatched : 0;
    }
  }

  return NextResponse.json({
    dailyClipLimit: 0,
    dailyMinutesLimit,
    dailySecondsWatched,
    liveDiscoveryEnabled,
    trustedChannelsOnly,
    onboardingCompleted,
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
      trustedChannelsOnly?: boolean;
      onboardingCompleted?: boolean;
      dailyMinutesLimit?: number;
      pinCode?: string;
    } = {};

    if (body.liveDiscoveryEnabled !== undefined) {
      updates.liveDiscoveryEnabled = Boolean(body.liveDiscoveryEnabled);
    }

    if (body.trustedChannelsOnly !== undefined) {
      updates.trustedChannelsOnly = Boolean(body.trustedChannelsOnly);
    }

    if (body.onboardingCompleted !== undefined) {
      updates.onboardingCompleted = Boolean(body.onboardingCompleted);
    }

    if (body.dailyMinutesLimit !== undefined) {
      const mins = Math.floor(Number(body.dailyMinutesLimit));
      if (!Number.isFinite(mins) || mins < 0 || mins > MAX_SCREEN_TIME_MINUTES) {
        return NextResponse.json(
          {
            error: `Daily screen-time limit must be between 0 (Unlimited) and ${MAX_SCREEN_TIME_MINUTES} minutes.`,
          },
          { status: 400 }
        );
      }
      updates.dailyMinutesLimit = mins;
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
      dailyMinutesLimit: updated.dailyMinutesLimit,
      dailySecondsWatched:
        updated.dailyWatchDate === getLocalDateKey()
          ? updated.dailySecondsWatched
          : 0,
      liveDiscoveryEnabled: updated.liveDiscoveryEnabled,
      trustedChannelsOnly: updated.trustedChannelsOnly,
      onboardingCompleted: updated.onboardingCompleted,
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
