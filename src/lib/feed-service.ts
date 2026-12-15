import { DemoPrefs, ensurePublicDefaultSeeded } from "./auth";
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
import {
  fetchShortsForTrustedChannels,
  StoredTrustedChannel,
} from "./youtube-channels";
import { computeScreenTimeStatus } from "./screen-time";
import { prisma } from "./prisma";

export interface FeedVideoItem {
  id: string;
  platform: "YOUTUBE";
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
  trustedChannelsOnly: boolean;
  trustedChannelsCount: number;
  watchDate: string;
  schedule: {
    dayOfWeek: DayOfWeek;
    themes: string[];
    allowedLanguages: string[];
    allowedPlatforms: string[];
    description: string;
  } | null;
  clipsWatchedToday: number;
  dailyMinutesLimit: number;
  dailySecondsWatched: number;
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
  trustedChannels: StoredTrustedChannel[];
}

let publicScopeCache: PublicScopeSnapshot | null = null;
const PUBLIC_SCOPE_TTL_MS = 60 * 1000;

export function clearPublicScopeCache() {
  publicScopeCache = null;
}

async function getPublicDefaultScope(): Promise<PublicScopeSnapshot> {
  if (
    publicScopeCache &&
    Date.now() - publicScopeCache.fetchedAt < PUBLIC_SCOPE_TTL_MS &&
    publicScopeCache.schedules.length > 0
  ) {
    return publicScopeCache;
  }

  await ensurePublicDefaultSeeded();
  const [schedules, videos, blockRules, trustedChannels] = await Promise.all([
    prisma.weeklySchedule.findMany({ where: { parentId: null } }),
    prisma.video.findMany({
      where: { parentId: null },
      orderBy: { createdAt: "asc" },
    }),
    prisma.blocklistRule.findMany({
      where: { parentId: null, isActive: true },
    }),
    prisma.trustedChannel.findMany({
      where: { parentId: null, isActive: true },
      select: {
        id: true,
        channelId: true,
        handle: true,
        channelTitle: true,
        channelUrl: true,
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  publicScopeCache = {
    fetchedAt: Date.now(),
    schedules,
    videos,
    blockRules,
    trustedChannels,
  };
  return publicScopeCache;
}

export async function buildKidsFeedData(params: {
  accountUserId: string | null;
  effectiveDay: DayOfWeek;
  isTestDayOverride: boolean;
  includeLiveDiscovery: boolean;
  excludeIds?: Set<string>;
  demoPrefs?: DemoPrefs | null;
}): Promise<KidsFeedPayload> {
  const {
    accountUserId,
    effectiveDay,
    isTestDayOverride,
    includeLiveDiscovery,
    excludeIds = new Set<string>(),
    demoPrefs = null,
  } = params;

  let activeParentId: string | null = null;
  let liveDiscoveryEnabled = true;
  let trustedChannelsOnly = false;
  let dailyMinutesLimit = 0;
  let dailySecondsWatched = 0;

  const watchDate = getLocalDateKey();

  if (accountUserId) {
    const user = await prisma.parentUser.findUnique({
      where: { id: accountUserId },
      select: {
        id: true,
        liveDiscoveryEnabled: true,
        trustedChannelsOnly: true,
        dailyMinutesLimit: true,
        dailyWatchDate: true,
        dailySecondsWatched: true,
      },
    });
    if (user) {
      activeParentId = user.id;
      liveDiscoveryEnabled = user.liveDiscoveryEnabled;
      trustedChannelsOnly = user.trustedChannelsOnly;
      dailyMinutesLimit = user.dailyMinutesLimit;
      dailySecondsWatched =
        user.dailyWatchDate === watchDate ? user.dailySecondsWatched : 0;
    }
  }

  const screenTime = computeScreenTimeStatus(
    dailyMinutesLimit,
    dailySecondsWatched
  );

  let schedule: (ScheduleFilterConfig & { dayOfWeek: string }) | null = null;
  let allVideos: FilterableVideo[] = [];
  let blockRules: ActiveBlockRule[] = [];
  let watchedExternalToday = new Set<string>();
  let clipsWatchedToday = 0;
  let trustedChannels: StoredTrustedChannel[] = [];

  if (activeParentId) {
    const [sch, vids, rules, todayLogs, channels] = await Promise.all([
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
      prisma.trustedChannel.findMany({
        where: { parentId: activeParentId, isActive: true },
        select: {
          id: true,
          channelId: true,
          handle: true,
          channelTitle: true,
          channelUrl: true,
        },
        orderBy: { createdAt: "asc" },
      }),
    ]);
    schedule = sch;
    allVideos = vids;
    blockRules = rules;
    trustedChannels = channels;
    clipsWatchedToday = todayLogs.length;
    watchedExternalToday = new Set(
      todayLogs
        .map((l) => l.externalId || l.videoId)
        .filter((x): x is string => Boolean(x))
    );
  } else {
    // Public visitors use 60s cached catalog + zero WatchLog DB queries (tracked in browser localStorage/cookie)
    const snap = await getPublicDefaultScope();
    const rawSchedule =
      snap.schedules.find((s) => s.dayOfWeek === effectiveDay) ?? null;
    schedule =
      rawSchedule && demoPrefs
        ? {
            ...rawSchedule,
            allowedLanguages: JSON.stringify(demoPrefs.allowedLanguages),
          }
        : rawSchedule;
    allVideos = snap.videos;
    blockRules = snap.blockRules;
    trustedChannels = snap.trustedChannels;
    if (demoPrefs) {
      trustedChannelsOnly = demoPrefs.trustedChannelsOnly;
      dailyMinutesLimit = demoPrefs.dailyMinutesLimit;
    }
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
    )
  );
  const seenCatalog = diversifyFeedOrder(
    shuffleArray(
      freshCatalog.filter(
        (v) =>
          watchedExternalToday.has(v.id) ||
          watchedExternalToday.has(v.externalId)
      )
    )
  );

  const catalogItems: FeedVideoItem[] = [...unwatchedCatalog, ...seenCatalog].map(
    (v) => ({
      id: v.id,
      platform: "YOUTUBE",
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

  const liveExclude = new Set(excludeIds);
  for (const w of watchedExternalToday) {
    if (w) liveExclude.add(w);
  }

  let trustedItems: FeedVideoItem[] = [];
  if (!screenTime.limitReached && trustedChannels.length > 0 && schedule) {
    const allowedLanguages = parseJsonStringArray(schedule.allowedLanguages);
    const themes = parseJsonStringArray(schedule.themes);
    const primaryTheme = themes[0] || "Trusted Channels";
    const fetchedTrusted = await fetchShortsForTrustedChannels({
      channels: trustedChannels,
      theme: primaryTheme,
      allowedLanguages,
      blockRules,
      excludeIds: liveExclude,
      limit: 20,
    });
    trustedItems = fetchedTrusted.map((item) => ({
      ...item,
      platform: "YOUTUBE",
    }));
  }

  const strictTrustedMode = trustedChannelsOnly && trustedChannels.length > 0;

  let liveItems: FeedVideoItem[] = [];
  let liveSafetyFiltered = 0;

  if (
    !screenTime.limitReached &&
    !strictTrustedMode &&
    includeLiveDiscovery &&
    liveDiscoveryEnabled &&
    schedule
  ) {
    const disallowedExternalIds = new Set(
      allVideos
        .filter((v) => v.approvalStatus !== "APPROVED")
        .map((v) => v.externalId)
    );
    for (const c of catalogItems) {
      disallowedExternalIds.add(c.externalId);
    }
    for (const t of trustedItems) {
      disallowedExternalIds.add(t.externalId);
    }

    const discovered = await discoverFilteredLiveShorts({
      themes: parseJsonStringArray(schedule.themes),
      allowedLanguages: parseJsonStringArray(schedule.allowedLanguages),
      allowedPlatforms: ["YOUTUBE"],
      schedule,
      blockRules,
      disallowedExternalIds,
      excludeIds: liveExclude,
      limit: 16,
    });
    liveItems = discovered.items.map((item) => ({
      ...item,
      platform: "YOUTUBE",
    }));
    liveSafetyFiltered = discovered.safetyFilteredCount;
  }

  const interleaved = screenTime.limitReached
    ? []
    : strictTrustedMode
      ? diversifyFeedOrder(trustedItems)
      : diversifyFeedOrder([
          ...trustedItems,
          ...catalogItems,
          ...shuffleArray(liveItems),
        ]);

  return {
    effectiveDay,
    isTestDayOverride,
    isParentLoggedIn: Boolean(activeParentId),
    liveDiscoveryEnabled,
    trustedChannelsOnly: strictTrustedMode,
    trustedChannelsCount: trustedChannels.length,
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
    dailyMinutesLimit: screenTime.dailyMinutesLimit,
    dailySecondsWatched: screenTime.dailySecondsWatched,
    limitReached: screenTime.limitReached,
    totalCatalogCount: allVideos.length,
    filteredOutCount:
      allVideos.length - eligibleCatalog.length + liveSafetyFiltered,
    videos: interleaved,
  };
}
