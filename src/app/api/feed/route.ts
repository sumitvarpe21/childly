import { NextRequest, NextResponse } from "next/server";
import {
  getDemoPrefsFromRequest,
  getDeviceTestDay,
  getLoggedInAccount,
} from "@/lib/auth";
import {
  DAYS_OF_WEEK,
  DayOfWeek,
  getDayOfWeekFromDate,
} from "@/lib/constants";
import { buildKidsFeedData } from "@/lib/feed-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const account = getLoggedInAccount(req);

  const clientDayParam = req.nextUrl.searchParams.get("clientDay")?.toUpperCase();
  const validClientDay =
    clientDayParam &&
    DAYS_OF_WEEK.includes(clientDayParam as DayOfWeek)
      ? (clientDayParam as DayOfWeek)
      : null;

  const excludeParam = req.nextUrl.searchParams.get("exclude") ?? "";
  const excludeIds = new Set(
    excludeParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const deviceTestDay = getDeviceTestDay(req);
  const demoPrefs = account ? null : getDemoPrefsFromRequest(req);
  const effectiveDay =
    deviceTestDay ?? validClientDay ?? getDayOfWeekFromDate();

  const payload = await buildKidsFeedData({
    accountUserId: account?.userId ?? null,
    effectiveDay,
    isTestDayOverride: Boolean(deviceTestDay),
    includeLiveDiscovery: true,
    excludeIds,
    demoPrefs,
  });

  return NextResponse.json(payload);
}
