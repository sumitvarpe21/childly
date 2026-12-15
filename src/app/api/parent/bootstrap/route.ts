import { isRazorpayConfigured } from "@/lib/billing";
import { isEmailDeliveryConfigured } from "@/lib/email-delivery";
import { MAX_TRUSTED_CHANNELS } from "@/lib/youtube-channels";
import { NextRequest, NextResponse } from "next/server";
import { getDeviceTestDay, requireAuthenticatedParent } from "@/lib/auth";
import {
  DAYS_OF_WEEK,
  getDayOfWeekFromDate,
  getLocalDateKey,
  parseJsonStringArray,
} from "@/lib/constants";
import { evaluateVideoEligibility } from "@/lib/filter-engine";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      {
        error:
          auth.status === "PIN_LOCKED"
            ? "Parent PIN required."
            : "Please log in to your Parent account.",
        code: auth.status,
      },
      { status: 401 }
    );
  }

  const user = auth.user;
  const liveDay = getDayOfWeekFromDate();
  const deviceTestDay = getDeviceTestDay(req);
  const effectiveDay = deviceTestDay ?? liveDay;
  const watchDate = getLocalDateKey();

  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  prisma.watchLog
    .deleteMany({
      where: { parentId: user.id, watchedAt: { lt: thirtyDaysAgo } },
    })
    .catch(() => {});

  const [
    scheduleRows,
    videos,
    rules,
    todayLogs,
    trustedChannels,
    defaultChannelsCount,
  ] = await Promise.all([
    prisma.weeklySchedule.findMany({ where: { parentId: user.id } }),
    prisma.video.findMany({
      where: { parentId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.blocklistRule.findMany({
      where: { parentId: user.id },
      orderBy: { createdAt: "desc" },
    }),
    prisma.watchLog.findMany({
      where: { parentId: user.id, watchDate },
      include: { video: true },
      orderBy: { watchedAt: "desc" },
    }),
    prisma.trustedChannel.findMany({
      where: { parentId: user.id },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
    prisma.trustedChannel.count({
      where: { parentId: null, isActive: true },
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
      title: log.video?.title || log.title || "YouTube Short",
      creatorName: log.video?.creatorName || log.creatorName || "Creator",
      platform: log.video?.platform || log.platform || "YOUTUBE",
      language: log.video?.language || "MULTI",
      sourceUrl: log.video?.sourceUrl || log.sourceUrl || "",
    },
  }));

  return NextResponse.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      emailVerified: user.emailVerified,
      planTier: user.planTier,
      planExpiresAt: user.planExpiresAt,
    },
    settings: {
      dailyClipLimit: 0,
      dailyMinutesLimit: user.dailyMinutesLimit,
      dailySecondsWatched:
        user.dailyWatchDate === watchDate ? user.dailySecondsWatched : 0,
      liveDiscoveryEnabled: user.liveDiscoveryEnabled,
      trustedChannelsOnly: user.trustedChannelsOnly,
      onboardingCompleted: user.onboardingCompleted,
      emailDeliveryConfigured: isEmailDeliveryConfigured(),
      paymentsConfigured: isRazorpayConfigured(),
      testDayOverride: deviceTestDay,
      effectiveDay,
      liveDay,
    },
    schedules,
    videos: annotatedVideos,
    trustedChannels,
    defaultChannelsCount,
    maxTrustedChannels: MAX_TRUSTED_CHANNELS,
    rules,
    watchSummary: {
      watchDate,
      effectiveDay,
      clipsWatchedToday: formattedTodayLogs.length,
      dailyMinutesLimit: user.dailyMinutesLimit,
      dailySecondsWatched:
        user.dailyWatchDate === watchDate ? user.dailySecondsWatched : 0,
      todayLogs: formattedTodayLogs,
      recentLogs: formattedTodayLogs,
    },
  });
}
