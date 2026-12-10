import { ensurePublicDefaultSeeded } from "./auth";
import {
  DayOfWeek,
  getLocalDateKey,
  parseJsonStringArray,
} from "./constants";
import {
  ActiveBlockRule,
  FilterableVideo,
  getEligibleVideosForDay,
  ScheduleFilterConfig,
} from "./filter-engine";
import {
  discoverFilteredLiveShorts,
  diversifyFeedOrder,
} from "./live-shorts";
import { prisma } from "./prisma";

export interface FeedVideoItem {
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
  isLiveDiscovered?: boolean;
}

export interface KidsFeedPayload {
  effectiveDay: DayOfWeek;
  isTestDayOverride: boolean;
  isParentLoggedIn: boolean;
  liveDiscoveryEnabled: boolean;
  watchDate: string;
  schedule: {
    dayOfWeek: DayOfWeek;
    themes: string[];
    allowedLanguages: string[];
    allowedPlatforms: string[];
    description: string;
  } | null;
  clipsWatchedToday: number;
  limitReached: boolean;
  totalCatalogCount: number;
  filteredOutCount: number;
  videos: FeedVideoItem[];
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// 60-second in-memory cache for logged-out public catalog/schedules so viral traffic makes ~0 extra DB reads
interface PublicScopeSnapshot {
  fetchedAt: number;
  schedules: Array<ScheduleFilterConfig & { dayOfWeek: string }>;
  videos: FilterableVideo[];
  blockRules: ActiveBlockRule[];
}

let publicScopeCache: PublicScopeSnapshot | null = null;
const PUBLIC_SCOPE_TTL_MS = 60 * 1000;

async function getPublicDefaultScope(): Promise<PublicScopeSnapshot> {
  if (
    publicScopeCache &&
    Date.now() - publicScopeCache.fetchedAt < PUBLIC_SCOPE_TTL_MS &&
    publicScopeCache.schedules.length > 0
  ) {
    return publicScopeCache;
  }

  await ensurePublicDefaultSeeded();
  const [schedules, videos, blockRules] = await Promise.all([
    prisma.weeklySchedule.findMany({ where: { parentId: null } }),
    prisma.video.findMany({
      where: { parentId: null },
      orderBy: { createdAt: "asc" },
    }),
    prisma.blocklistRule.findMany({
      where: { parentId: null, isActive: true },
    }),
  ]);

  publicScopeCache = {
    fetchedAt: Date.now(),
    schedules,
    videos,
    blockRules,
  };
  return publicScopeCache;
}

export async function buildKidsFeedData(params: {
  accountUserId: string | null;
  effectiveDay: DayOfWeek;
  isTestDayOverride: boolean;
  includeLiveDiscovery: boolean;
  excludeIds?: Set<string>;
}): Promise<KidsFeedPayload> {
  const {
    accountUserId,
    effectiveDay,
    isTestDayOverride,
    includeLiveDiscovery,
    excludeIds = new Set<string>(),
  } = params;

  let activeParentId: string | null = null;
  let liveDiscoveryEnabled = true;

  if (accountUserId) {
    const user = await prisma.parentUser.findUnique({
      where: { id: accountUserId },
      select: { id: true, liveDiscoveryEnabled: true },
    });
    if (user) {
      activeParentId = user.id;
      liveDiscoveryEnabled = user.liveDiscoveryEnabled;
    }
  }

  const watchDate = getLocalDateKey();

  let schedule: (ScheduleFilterConfig & { dayOfWeek: string }) | null = null;
  let allVideos: FilterableVideo[] = [];
  let blockRules: ActiveBlockRule[] = [];
  let watchedExternalToday = new Set<string>();
  let clipsWatchedToday = 0;

  if (activeParentId) {
    const [sch, vids, rules, todayLogs] = await Promise.all([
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
    schedule = sch;
    allVideos = vids;
    blockRules = rules;
    clipsWatchedToday = todayLogs.length;
    watchedExternalToday = new Set(
      todayLogs
        .map((l) => l.externalId || l.videoId)
        .filter((x): x is string => Boolean(x))
    );
  } else {
    // Public visitors use 60s cached catalog + zero WatchLog DB queries (tracked in browser localStorage/cookie)
    const snap = await getPublicDefaultScope();
    schedule = snap.schedules.find((s) => s.dayOfWeek === effectiveDay) ?? null;
    allVideos = snap.videos;
    blockRules = snap.blockRules;
  }

  const eligibleCatalog = getEligibleVideosForDay(
    allVideos,
    schedule,
    blockRules
  );

  const freshCatalog = eligibleCatalog.filter(
    (v) => !excludeIds.has(v.id) && !excludeIds.has(v.externalId)
  );

  const unwatchedCatalog = diversifyFeedOrder(
    shuffleArray(
      freshCatalog.filter(
        (v) =>
          !watchedExternalToday.has(v.id) &&
          !watchedExternalToday.has(v.externalId)
      )
    ),
    2
  );
  const seenCatalog = diversifyFeedOrder(
    shuffleArray(
      freshCatalog.filter(
        (v) =>
          watchedExternalToday.has(v.id) ||
          watchedExternalToday.has(v.externalId)
      )
    ),
    2
  );

  const catalogItems: FeedVideoItem[] = [...unwatchedCatalog, ...seenCatalog].map(
    (v) => ({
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
    })
  );

  let liveItems: FeedVideoItem[] = [];
  let liveSafetyFiltered = 0;

  if (includeLiveDiscovery && liveDiscoveryEnabled && schedule) {
    const disallowedExternalIds = new Set(
      allVideos
        .filter((v) => v.approvalStatus !== "APPROVED")
        .map((v) => v.externalId)
    );
    for (const c of catalogItems) {
      disallowedExternalIds.add(c.externalId);
    }

    const liveExclude = new Set(excludeIds);
    for (const w of watchedExternalToday) {
      if (w) liveExclude.add(w);
    }

    const discovered = await discoverFilteredLiveShorts({
      themes: parseJsonStringArray(schedule.themes),
      allowedLanguages: parseJsonStringArray(schedule.allowedLanguages),
      allowedPlatforms: parseJsonStringArray(schedule.allowedPlatforms),
      schedule,
      blockRules,
      disallowedExternalIds,
      excludeIds: liveExclude,
      limit: 16,
    });
    liveItems = discovered.items;
    liveSafetyFiltered = discovered.safetyFilteredCount;
  }

  const interleaved = diversifyFeedOrder(
    [...catalogItems, ...shuffleArray(liveItems)],
    2
  );

  return {
    effectiveDay,
    isTestDayOverride,
    isParentLoggedIn: Boolean(activeParentId),
    liveDiscoveryEnabled,
    watchDate,
    schedule: schedule
      ? {
          dayOfWeek: schedule.dayOfWeek as DayOfWeek,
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
    videos: interleaved,
  };
}
