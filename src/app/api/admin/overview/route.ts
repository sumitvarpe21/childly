import { NextRequest, NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import { getLocalDateKey, parseJsonStringArray } from "@/lib/constants";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isAdminAuthenticated(req)) {
    return NextResponse.json({ error: "Admin login required." }, { status: 401 });
  }

  const todayKey = getLocalDateKey();
  const liveCutoff = new Date(Date.now() - 90 * 1000);
  const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [
    parents,
    totalVideos,
    approvedVideos,
    pendingVideos,
    blockedVideos,
    totalBlockRules,
    totalWatchLogs,
    totalWatchLogsToday,
    globalSettings,
    globalSchedules,
    globalBlockRules,
    globalVideos,
    globalTrustedChannels,
    livePools,
    recentWatchLogs,
    liveSessions,
    totalUniqueViewers,
    totalGuestViewers,
    totalLoggedInViewers,
    activeTodayViewers,
  ] = await Promise.all([
    prisma.parentUser.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        pinCode: true,
        liveDiscoveryEnabled: true,
        createdAt: true,
        updatedAt: true,
        _count: {
          select: {
            schedules: true,
            videos: true,
            blockRules: true,
            watchLogs: true,
          },
        },
      },
    }),
    prisma.video.count(),
    prisma.video.count({ where: { approvalStatus: "APPROVED" } }),
    prisma.video.count({ where: { approvalStatus: "PENDING" } }),
    prisma.video.count({ where: { approvalStatus: "BLOCKED" } }),
    prisma.blocklistRule.count({ where: { isActive: true } }),
    prisma.watchLog.count(),
    prisma.watchLog.count({ where: { watchDate: todayKey } }),
    prisma.parentSettings.findUnique({ where: { id: 1 } }),
    prisma.weeklySchedule.findMany({
      where: { parentId: null },
      orderBy: { dayOfWeek: "asc" },
    }),
    prisma.blocklistRule.findMany({
      where: { parentId: null },
      orderBy: { createdAt: "desc" },
    }),
    prisma.video.findMany({
      where: { parentId: null },
      orderBy: { createdAt: "desc" },
      take: 60,
    }),
    prisma.trustedChannel.findMany({
      where: { parentId: null },
      orderBy: { createdAt: "desc" },
    }),
    prisma.liveDiscoveryPool.findMany({
      orderBy: { updatedAt: "desc" },
    }),
    prisma.watchLog.findMany({
      orderBy: { watchedAt: "desc" },
      take: 40,
      include: {
        parent: {
          select: { name: true, email: true },
        },
      },
    }),
    prisma.viewerSession.findMany({
      where: { isActive: true, lastSeenAt: { gte: liveCutoff } },
      orderBy: { lastSeenAt: "desc" },
      take: 100,
      include: {
        parent: {
          select: { name: true, email: true },
        },
      },
    }),
    prisma.viewerSession.count(),
    prisma.viewerSession.count({ where: { isLoggedIn: false } }),
    prisma.viewerSession.count({ where: { isLoggedIn: true } }),
    prisma.viewerSession.count({ where: { lastSeenAt: { gte: last24h } } }),
  ]);

  const formattedPools = livePools.map((pool) => {
    let itemCount = 0;
    try {
      const parsed = JSON.parse(pool.itemsJson);
      if (Array.isArray(parsed)) itemCount = parsed.length;
    } catch {
      itemCount = 0;
    }
    return {
      id: pool.id,
      cacheKey: pool.cacheKey,
      itemCount,
      updatedAt: pool.updatedAt,
    };
  });

  const formattedSchedules = globalSchedules.map((row) => ({
    id: row.id,
    dayOfWeek: row.dayOfWeek,
    themes: parseJsonStringArray(row.themes),
    allowedLanguages: parseJsonStringArray(row.allowedLanguages),
    allowedPlatforms: parseJsonStringArray(row.allowedPlatforms),
  }));

  const liveLoggedIn = liveSessions.filter((s) => s.isLoggedIn).length;
  const liveGuests = liveSessions.length - liveLoggedIn;

  return NextResponse.json({
    stats: {
      totalParents: parents.length,
      liveWatchingNow: liveSessions.length,
      liveLoggedIn,
      liveGuests,
      totalUniqueViewers,
      totalGuestViewers,
      totalLoggedInViewers,
      activeTodayViewers,
      totalVideos,
      approvedVideos,
      pendingVideos,
      blockedVideos,
      totalBlockRules,
      totalWatchLogs,
      totalWatchLogsToday,
      livePoolEntries: formattedPools.length,
    },
    parents,
    liveSessions,
    globalSettings,
    globalSchedules: formattedSchedules,
    globalBlockRules,
    globalVideos,
    globalTrustedChannels,
    livePools: formattedPools,
    recentWatchLogs,
  });
}
