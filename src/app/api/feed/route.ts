import { NextRequest, NextResponse } from "next/server";
import {
  ensurePublicDefaultSeeded,
  getDeviceTestDay,
  getLoggedInAccount,
} from "@/lib/auth";
import {
  DAYS_OF_WEEK,
  getDayOfWeekFromDate,
  getLocalDateKey,
  parseJsonStringArray,
} from "@/lib/constants";
import { getEligibleVideosForDay } from "@/lib/filter-engine";
import { discoverFilteredLiveShorts } from "@/lib/live-shorts";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function GET(req: NextRequest) {
  const account = getLoggedInAccount(req);
  let activeParentId: string | null = null;
  let liveDiscoveryEnabled = true;

  if (account) {
    const user = await prisma.parentUser.findUnique({
      where: { id: account.userId },
      select: { id: true, liveDiscoveryEnabled: true },
    });
    if (user) {
      activeParentId = user.id;
      liveDiscoveryEnabled = user.liveDiscoveryEnabled;
    }
  }

  if (!activeParentId) {
    await ensurePublicDefaultSeeded();
  }

  const clientDayParam = req.nextUrl.searchParams.get("clientDay")?.toUpperCase();
  const validClientDay =
    clientDayParam &&
    DAYS_OF_WEEK.includes(clientDayParam as (typeof DAYS_OF_WEEK)[number])
      ? clientDayParam
      : null;

  const excludeParam = req.nextUrl.searchParams.get("exclude") ?? "";
  const excludeIds = new Set(
    excludeParam
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const deviceTestDay = getDeviceTestDay(req);
  const effectiveDay =
    deviceTestDay ?? validClientDay ?? getDayOfWeekFromDate();
  const watchDate = getLocalDateKey();

  const [schedule, allVideos, blockRules, todayLogs] = await Promise.all([
    prisma.weeklySchedule.findFirst({
      where: { parentId: activeParentId, dayOfWeek: effectiveDay },
    }),
    prisma.video.findMany({
      where: { parentId: activeParentId },
      orderBy: { createdAt: "asc" },
    }),
    prisma.blocklistRule.findMany({
      where: { parentId: activeParentId, isActive: true },
    }),
    prisma.watchLog.findMany({
      where: { parentId: activeParentId, watchDate },
      orderBy: { watchedAt: "desc" },
    }),
  ]);

  const clipsWatchedToday = todayLogs.length;

  const eligibleCatalog = getEligibleVideosForDay(
    allVideos,
    schedule,
    blockRules
  );

  const watchedExternalToday = new Set(
    todayLogs.map((l) => l.externalId || l.videoId).filter(Boolean)
  );

  const freshCatalog = eligibleCatalog.filter(
    (v) => !excludeIds.has(v.id) && !excludeIds.has(v.externalId)
  );

  const unwatchedCatalog = shuffleArray(
    freshCatalog.filter(
      (v) =>
        !watchedExternalToday.has(v.id) &&
        !watchedExternalToday.has(v.externalId)
    )
  );
  const seenCatalog = shuffleArray(
    freshCatalog.filter(
      (v) =>
        watchedExternalToday.has(v.id) ||
        watchedExternalToday.has(v.externalId)
    )
  );

  const catalogItems = [...unwatchedCatalog, ...seenCatalog].map((v) => ({
    id: v.id,
    platform: v.platform as "YOUTUBE" | "INSTAGRAM",
    externalId: v.externalId,
    sourceUrl: v.sourceUrl,
    embedUrl: v.embedUrl,
    title: v.title,
    creatorName: v.creatorName,
    theme: v.theme,
    language: v.language,
    ageGroup: v.ageGroup,
    durationSeconds: v.durationSeconds,
    isLiveDiscovered: false,
  }));

  let liveItems: Array<{
    id: string;
    platform: "YOUTUBE" | "INSTAGRAM";
    externalId: string;
    sourceUrl: string;
    embedUrl: string;
    title: string;
    creatorName: string;
    theme: string;
    language: string;
    ageGroup: string;
    durationSeconds: number;
    isLiveDiscovered: boolean;
  }> = [];
  let liveSafetyFiltered = 0;

  if (liveDiscoveryEnabled && schedule) {
    const disallowedExternalIds = new Set(
      allVideos
        .filter((v) => v.approvalStatus !== "APPROVED")
        .map((v) => v.externalId)
    );
    for (const c of catalogItems) {
      disallowedExternalIds.add(c.externalId);
    }

    const discovered = await discoverFilteredLiveShorts({
      themes: parseJsonStringArray(schedule.themes),
      allowedLanguages: parseJsonStringArray(schedule.allowedLanguages),
      allowedPlatforms: parseJsonStringArray(schedule.allowedPlatforms),
      schedule,
      blockRules,
      disallowedExternalIds,
      excludeIds,
      limit: 12,
    });
    liveItems = discovered.items;
    liveSafetyFiltered = discovered.safetyFilteredCount;
  }

  const combined = [...catalogItems, ...shuffleArray(liveItems)];

  return NextResponse.json({
    effectiveDay,
    isTestDayOverride: Boolean(deviceTestDay),
    isParentLoggedIn: Boolean(activeParentId),
    liveDiscoveryEnabled,
    watchDate,
    schedule: schedule
      ? {
          dayOfWeek: schedule.dayOfWeek,
          themes: parseJsonStringArray(schedule.themes),
          allowedLanguages: parseJsonStringArray(schedule.allowedLanguages),
          allowedPlatforms: parseJsonStringArray(schedule.allowedPlatforms),
          description: schedule.description ?? "",
        }
      : null,
    clipsWatchedToday,
    limitReached: false,
    totalCatalogCount: allVideos.length,
    filteredOutCount:
      allVideos.length - eligibleCatalog.length + liveSafetyFiltered,
    videos: combined,
  });
}
