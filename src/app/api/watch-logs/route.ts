import { NextRequest, NextResponse } from "next/server";
import { getParentSettings, isParentAuthorized } from "@/lib/auth";
import { getDayOfWeekFromDate, getLocalDateKey } from "@/lib/constants";
import { evaluateVideoEligibility } from "@/lib/filter-engine";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const settings = await getParentSettings();
  const effectiveDay = settings.testDayOverride ?? getDayOfWeekFromDate();
  const watchDate = getLocalDateKey();

  const [todayLogs, recentLogs] = await Promise.all([
    prisma.watchLog.findMany({
      where: { watchDate },
      include: { video: true },
      orderBy: { watchedAt: "desc" },
    }),
    prisma.watchLog.findMany({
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

    const settings = await getParentSettings();
    const effectiveDay = settings.testDayOverride ?? getDayOfWeekFromDate();
    const watchDate = getLocalDateKey();

    const [catalogVideo, schedule, blockRules, todayCount] = await Promise.all([
      videoId && !videoId.startsWith("live-")
        ? prisma.video.findUnique({ where: { id: videoId } })
        : externalId
          ? prisma.video.findFirst({ where: { externalId } })
          : Promise.resolve(null),
      prisma.weeklySchedule.findUnique({ where: { dayOfWeek: effectiveDay } }),
      prisma.blocklistRule.findMany({ where: { isActive: true } }),
      prisma.watchLog.count({ where: { watchDate } }),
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
          log,
          clipsWatchedToday: todayCount + 1,
          limitReached: false,
        },
        { status: 201 }
      );
    }

    // Live-discovered Short watch log (no daily limit cap!)
    const log = await prisma.watchLog.create({
      data: {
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
        log,
        clipsWatchedToday: todayCount + 1,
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

export async function DELETE(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const watchDate = getLocalDateKey();
  await prisma.watchLog.deleteMany({ where: { watchDate } });
  return NextResponse.json({ reset: true, watchDate });
}
