import { NextRequest, NextResponse } from "next/server";
import {
  getDeviceTestDay,
  getLoggedInAccount,
  requireAuthenticatedParent,
} from "@/lib/auth";
import { getDayOfWeekFromDate, getLocalDateKey } from "@/lib/constants";
import { evaluateVideoEligibility } from "@/lib/filter-engine";
import { prisma } from "@/lib/prisma";
import {
  computeScreenTimeStatus,
  mergeElapsedWatchSeconds,
} from "@/lib/screen-time";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login required." },
      { status: 401 }
    );
  }

  const effectiveDay = getDeviceTestDay(req) ?? getDayOfWeekFromDate();
  const watchDate = getLocalDateKey();

  // Prune watch logs older than 30 days in background so Supabase free 500MB stays lean
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  prisma.watchLog
    .deleteMany({
      where: { parentId: auth.user.id, watchedAt: { lt: thirtyDaysAgo } },
    })
    .catch(() => {});

  const [todayLogs, recentLogs] = await Promise.all([
    prisma.watchLog.findMany({
      where: { parentId: auth.user.id, watchDate },
      include: { video: true },
      orderBy: { watchedAt: "desc" },
    }),
    prisma.watchLog.findMany({
      where: { parentId: auth.user.id },
      take: 40,
      include: { video: true },
      orderBy: { watchedAt: "desc" },
    }),
  ]);

  const formatLog = (log: (typeof todayLogs)[number]) => ({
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
  });

  return NextResponse.json({
    watchDate,
    effectiveDay,
    clipsWatchedToday: todayLogs.length,
    todayLogs: todayLogs.map(formatLog),
    recentLogs: recentLogs.map(formatLog),
  });
}

export async function POST(req: NextRequest) {
  try {
    // Only write WatchLog rows to PostgreSQL when a Parent account is logged in.
    // Anonymous visitors track seen history in browser localStorage/cookie (0 DB bloat!).
    const account = getLoggedInAccount(req);
    if (!account) {
      return NextResponse.json({ logged: false, skipped: "anonymous" });
    }

    const body = await req.json();
    const videoId = body.videoId ? String(body.videoId).trim() : null;
    const externalId = body.externalId ? String(body.externalId).trim() : null;
    const platform = String(body.platform ?? "YOUTUBE").trim().toUpperCase();
    const title = String(body.title ?? "").trim();
    const creatorName = String(body.creatorName ?? "").trim();
    const sourceUrl = String(body.sourceUrl ?? "").trim();
    const theme = String(body.theme ?? "").trim();

    if (!videoId && !externalId) {
      return NextResponse.json(
        { error: "videoId or externalId is required." },
        { status: 400 }
      );
    }

    const activeParentId = account.userId;
    const effectiveDay = getDeviceTestDay(req) ?? getDayOfWeekFromDate();
    const watchDate = getLocalDateKey();

    const [catalogVideo, schedule, blockRules] = await Promise.all([
      videoId && !videoId.startsWith("live-")
        ? prisma.video.findFirst({
            where: { id: videoId, parentId: activeParentId },
          })
        : externalId
          ? prisma.video.findFirst({
              where: { externalId, parentId: activeParentId },
            })
          : Promise.resolve(null),
      prisma.weeklySchedule.findFirst({
        where: { parentId: activeParentId, dayOfWeek: effectiveDay },
      }),
      prisma.blocklistRule.findMany({
        where: { parentId: activeParentId, isActive: true },
      }),
    ]);

    if (catalogVideo) {
      const evalResult = evaluateVideoEligibility(
        catalogVideo,
        schedule,
        blockRules
      );
      if (!evalResult.eligible) {
        return NextResponse.json(
          {
            error: "This clip is not eligible for today's Kids Mode feed.",
            reasons: evalResult.reasons,
          },
          { status: 403 }
        );
      }

      const log = await prisma.watchLog.create({
        data: {
          parentId: activeParentId,
          videoId: catalogVideo.id,
          externalId: catalogVideo.externalId,
          platform: catalogVideo.platform,
          title: catalogVideo.title,
          creatorName: catalogVideo.creatorName,
          sourceUrl: catalogVideo.sourceUrl,
          dayOfWeek: effectiveDay,
          watchDate,
          theme: catalogVideo.theme,
        },
      });

      return NextResponse.json(
        {
          logged: true,
          log,
          limitReached: false,
        },
        { status: 201 }
      );
    }

    const log = await prisma.watchLog.create({
      data: {
        parentId: activeParentId,
        videoId: null,
        externalId,
        platform,
        title: title || "Live Filtered Short",
        creatorName: creatorName || "YouTube Creator",
        sourceUrl,
        dayOfWeek: effectiveDay,
        watchDate,
        theme: theme || "Character Building",
      },
    });

    return NextResponse.json(
      {
        logged: true,
        log,
        limitReached: false,
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to record watch log." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const account = getLoggedInAccount(req);
    if (!account) {
      return NextResponse.json({ logged: false, skipped: "anonymous" });
    }

    const body = await req.json().catch(() => ({}));
    const rawDelta = Math.floor(Number(body?.addSeconds ?? 0));
    const addSeconds = Math.max(0, Math.min(120, Number.isFinite(rawDelta) ? rawDelta : 0));
    const watchDate = getLocalDateKey();

    const user = await prisma.parentUser.findUnique({
      where: { id: account.userId },
      select: {
        id: true,
        dailyMinutesLimit: true,
        dailyWatchDate: true,
        dailySecondsWatched: true,
      },
    });
    if (!user) {
      return NextResponse.json({ logged: false, skipped: "missing_user" });
    }

    const merged = mergeElapsedWatchSeconds({
      storedDate: user.dailyWatchDate,
      storedSeconds: user.dailySecondsWatched,
      todayDate: watchDate,
      deltaSeconds: addSeconds,
    });

    if (addSeconds > 0 || user.dailyWatchDate !== watchDate) {
      await prisma.parentUser.update({
        where: { id: user.id },
        data: {
          dailyWatchDate: merged.watchDate,
          dailySecondsWatched: merged.totalSeconds,
        },
      });
    }

    const status = computeScreenTimeStatus(
      user.dailyMinutesLimit,
      merged.totalSeconds
    );
    return NextResponse.json({
      logged: true,
      watchDate,
      dailyMinutesLimit: status.dailyMinutesLimit,
      dailySecondsWatched: status.dailySecondsWatched,
      limitReached: status.limitReached,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to sync screen time." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuthenticatedParent(req);
  if (auth.status !== "AUTHORIZED" || !auth.user) {
    return NextResponse.json(
      { error: "Parent login required." },
      { status: 401 }
    );
  }

  const watchDate = getLocalDateKey();
  await prisma.$transaction([
    prisma.watchLog.deleteMany({
      where: { parentId: auth.user.id, watchDate },
    }),
    prisma.parentUser.update({
      where: { id: auth.user.id },
      data: {
        dailyWatchDate: watchDate,
        dailySecondsWatched: 0,
      },
    }),
  ]);
  return NextResponse.json({ reset: true, watchDate });
}
