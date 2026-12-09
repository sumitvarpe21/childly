import { NextRequest, NextResponse } from "next/server";
import {
  getDeviceTestDay,
  getParentSettings,
  isParentAuthorized,
} from "@/lib/auth";
import {
  DAYS_OF_WEEK,
  getDayOfWeekFromDate,
  getLocalDateKey,
  parseJsonStringArray,
} from "@/lib/constants";
import { evaluateVideoEligibility } from "@/lib/filter-engine";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/**
 * Single round-trip bootstrap endpoint for ParentDashboardView.
 * Replaces 5 separate parallel API requests with 1 fast query batch.
 */
export async function GET(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const liveDay = getDayOfWeekFromDate();
  const deviceTestDay = getDeviceTestDay(req);
  const effectiveDay = deviceTestDay ?? liveDay;
  const watchDate = getLocalDateKey();

  const [settings, scheduleRows, videos, rules, todayLogs] = await Promise.all([
    getParentSettings(),
    prisma.weeklySchedule.findMany(),
    prisma.video.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.blocklistRule.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.watchLog.findMany({
      where: { watchDate },
      include: { video: true },
      orderBy: { watchedAt: "desc" },
    }),
  ]);

  const byDay = new Map(scheduleRows.map((r) => [r.dayOfWeek, r]));
  const schedules = DAYS_OF_WEEK.map((day) => {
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

  const activeRules = rules.filter((r) => r.isActive);
  const todayScheduleRow = byDay.get(effectiveDay) ?? null;

  const annotatedVideos = videos.map((video) => {
    const evalResult = evaluateVideoEligibility(
      video,
      todayScheduleRow,
      activeRules
    );
    return {
      ...video,
      eligibleToday: evalResult.eligible,
      blockedByRules: evalResult.blockedByRules,
      filterReasons: evalResult.reasons,
    };
  });

  const formattedTodayLogs = todayLogs.map((log) => ({
    id: log.id,
    videoId: log.videoId,
    externalId: log.externalId ?? log.video?.externalId ?? null,
    dayOfWeek: log.dayOfWeek,
    watchDate: log.watchDate,
    theme: log.theme,
    watchedAt: log.watchedAt,
    video: {
      title: log.video?.title || log.title || "Short / Reel",
      creatorName: log.video?.creatorName || log.creatorName || "Creator",
      platform: log.video?.platform || log.platform || "YOUTUBE",
      language: log.video?.language || "MULTI",
      sourceUrl: log.video?.sourceUrl || log.sourceUrl || "",
    },
  }));

  return NextResponse.json({
    settings: {
      dailyClipLimit: settings.dailyClipLimit,
      liveDiscoveryEnabled: settings.liveDiscoveryEnabled,
      testDayOverride: deviceTestDay,
      effectiveDay,
      liveDay,
    },
    schedules,
    videos: annotatedVideos,
    rules,
    watchSummary: {
      watchDate,
      effectiveDay,
      clipsWatchedToday: formattedTodayLogs.length,
      todayLogs: formattedTodayLogs,
      recentLogs: formattedTodayLogs,
    },
  });
}
