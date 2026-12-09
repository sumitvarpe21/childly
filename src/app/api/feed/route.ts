import { NextRequest, NextResponse } from "next/server";
import { getDeviceTestDay, getParentSettings } from "@/lib/auth";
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
  const settings = await getParentSettings();

  // Optional client local day fallback only when Parent has NOT set a testDayOverride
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
    prisma.weeklySchedule.findUnique({ where: { dayOfWeek: effectiveDay } }),
    prisma.video.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.blocklistRule.findMany({ where: { isActive: true } }),
    prisma.watchLog.findMany({
      where: { watchDate },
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
      (v) => !watchedExternalToday.has(v.id) && !watchedExternalToday.has(v.externalId)
    )
  );
  const seenCatalog = shuffleArray(
    freshCatalog.filter(
      (v) => watchedExternalToday.has(v.id) || watchedExternalToday.has(v.externalId)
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

  // Real-time live Shorts discovery filtered by today's schedule & blocklist rules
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

  if (settings.liveDiscoveryEnabled && schedule) {
    const disallowedExternalIds = new Set(
      allVideos
        .filter((v) => v.approvalStatus !== "APPROVED")
        .map((v) => v.externalId)
    );
    // Avoid duplicating items already in catalogItems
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

  // Interleave curated + live filtered Shorts for an unlimited, fresh stream
  const combined = [...catalogItems, ...shuffleArray(liveItems)];

  return NextResponse.json({
    effectiveDay,
    isTestDayOverride: Boolean(deviceTestDay),
    liveDiscoveryEnabled: settings.liveDiscoveryEnabled,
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
