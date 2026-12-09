import { NextRequest, NextResponse } from "next/server";
import { getParentSettings, isParentAuthorized } from "@/lib/auth";
import {
  APPROVAL_STATUSES,
  getDayOfWeekFromDate,
  LANGUAGES,
} from "@/lib/constants";
import { evaluateVideoEligibility } from "@/lib/filter-engine";
import { prisma } from "@/lib/prisma";
import { parseVideoUrl } from "@/lib/video-url";

export async function GET(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  const [videos, rules, settings] = await Promise.all([
    prisma.video.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.blocklistRule.findMany({ where: { isActive: true } }),
    getParentSettings(),
  ]);

  const effectiveDay = settings.testDayOverride ?? getDayOfWeekFromDate();
  const todaySchedule = await prisma.weeklySchedule.findUnique({
    where: { dayOfWeek: effectiveDay },
  });

  const annotated = videos.map((video) => {
    const evalResult = evaluateVideoEligibility(video, todaySchedule, rules);
    return {
      ...video,
      eligibleToday: evalResult.eligible,
      blockedByRules: evalResult.blockedByRules,
      filterReasons: evalResult.reasons,
    };
  });

  return NextResponse.json({ videos: annotated, effectiveDay });
}

export async function POST(req: NextRequest) {
  if (!(await isParentAuthorized(req))) {
    return NextResponse.json({ error: "Parent PIN required." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const rawUrl = String(body.sourceUrl ?? "");
    const parsed = parseVideoUrl(rawUrl);

    // Optional live check via YouTube oEmbed: reject horizontal regular videos
    if (parsed.platform === "YOUTUBE") {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 2500);
        const oeRes = await fetch(
          `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.sourceUrl)}&format=json`,
          { signal: controller.signal }
        );
        clearTimeout(timer);
        if (oeRes.ok) {
          const oe = (await oeRes.json()) as { width?: number; height?: number };
          if (
            typeof oe.width === "number" &&
            typeof oe.height === "number" &&
            oe.width > oe.height
          ) {
            return NextResponse.json(
              {
                error:
                  "This YouTube link is a horizontal regular video, not a vertical YouTube Short. Childly supports Shorts and Reels only.",
              },
              { status: 400 }
            );
          }
        }
      } catch {
        // Ignore network/timeout issues and rely on URL format validation
      }
    }

    const title = String(body.title ?? "").trim();
    const creatorName = String(body.creatorName ?? "").trim();
    const theme = String(body.theme ?? "").trim();
    const language = String(body.language ?? "ENGLISH").trim().toUpperCase();
    const ageGroup = String(body.ageGroup ?? "6-12").trim() || "6-12";
    const durationSeconds = Number(body.durationSeconds ?? 45) || 45;
    const approvalStatus = String(body.approvalStatus ?? "APPROVED")
      .trim()
      .toUpperCase();
    const tags = String(body.tags ?? "").trim();

    if (!title || !creatorName || !theme) {
      return NextResponse.json(
        { error: "Title, creator name, and theme are required." },
        { status: 400 }
      );
    }

    if (!LANGUAGES.includes(language as (typeof LANGUAGES)[number])) {
      return NextResponse.json(
        { error: "Language must be MARATHI, HINDI, or ENGLISH." },
        { status: 400 }
      );
    }

    if (
      !APPROVAL_STATUSES.includes(
        approvalStatus as (typeof APPROVAL_STATUSES)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Invalid approval status." },
        { status: 400 }
      );
    }

    const existing = await prisma.video.findUnique({
      where: {
        platform_externalId: {
          platform: parsed.platform,
          externalId: parsed.externalId,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "This video is already in your Childly catalog." },
        { status: 409 }
      );
    }

    const created = await prisma.video.create({
      data: {
        platform: parsed.platform,
        externalId: parsed.externalId,
        sourceUrl: parsed.sourceUrl,
        embedUrl: parsed.embedUrl,
        title,
        creatorName,
        theme,
        language,
        ageGroup,
        durationSeconds: Math.max(5, Math.min(600, durationSeconds)),
        approvalStatus,
        tags,
      },
    });

    return NextResponse.json({ video: created }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to add video.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
