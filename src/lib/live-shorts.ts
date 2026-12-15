import {
  ActiveBlockRule,
  evaluateVideoEligibility,
  ScheduleFilterConfig,
} from "./filter-engine";
import { prisma } from "./prisma";
import {
  isYouTubeApiConfigured,
  searchYouTubeShortsViaApi,
} from "./youtube-api";

export interface LiveShortItem {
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
  isLiveDiscovered: true;
}

export const DEFAULT_SAFETY_BLOCK_KEYWORDS = [
  "prank",
  "roast",
  "18+",
  "adult",
  "nsfw",
  "scary",
  "horror",
  "ghost",
  "murder",
  "crime",
  "abuse",
  "slang",
  "cuss",
  "drunk",
  "alcohol",
  "gambling",
  "betting",
  "casino",
  "troll",
  "gossip",
  "bikini",
  "sexy",
  "blood",
  "gore",
  "weapon",
  "gun",
  "kill",
  "death",
  "fight",
  "cringe",
  "sigma",
  "boyfriend",
  "girlfriend",
  "podcast",
  "movie",
  "review",
  "trailer",
  "mystery",
  "boxoffice",
  "box office",
  "bollywood",
  "cinema",
  "film",
  "interview",
  "reaction",
  "akshat gupta",
  "beer biceps",
  "ranveer",
];

/**
 * Rejects non-selected regional Unicode scripts (e.g. Gujarati, Tamil, Telugu,
 * Kannada, Malayalam, Bengali, Gurmukhi, Odia, Arabic/Urdu) and Devanagari
 * unless MARATHI or HINDI is explicitly allowed.
 */
export function hasDisallowedScript(
  text: string,
  allowedLanguages: string[]
): boolean {
  if (!text) return false;
  const allowDevanagari =
    allowedLanguages.includes("MARATHI") || allowedLanguages.includes("HINDI");

  // Always block scripts outside Marathi / Hindi / English
  const nonTargetScripts =
    /[\u0980-\u09FF\u0A00-\u0A7F\u0A80-\u0AFF\u0B00-\u0B7F\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0600-\u06FF]/;
  if (nonTargetScripts.test(text)) {
    return true;
  }

  // Block Devanagari when only ENGLISH (or no Devanagari language) is selected
  if (!allowDevanagari && /[\u0900-\u097F]/.test(text)) {
    return true;
  }

  // Block explicit unselected regional language labels written in Latin/English script
  const nonTargetLangTags =
    /\b(telugu|tamil|kannada|malayalam|gujarati|bengali|bangla|punjabi|gurmukhi|odia|oriya|assamese|urdu|bhojpuri)\b/i;
  if (nonTargetLangTags.test(text)) {
    return true;
  }

  return false;
}

// Deep, varied sub-topic queries per theme & language
const THEME_QUERIES: Record<string, Record<string, string[]>> = {
  "Knowledge & General Awareness": {
    ENGLISH: [
      "space facts for kids #shorts",
      "general knowledge quiz for kids #shorts",
      "ocean facts for kids #shorts",
      "inventions history kids #shorts",
      "geography facts for kids #shorts",
      "solar system planets kids #shorts",
      "wonders of the world kids #shorts",
      "amazing animal facts kids #shorts",
      "human body facts for kids #shorts",
      "dinosaur facts for kids #shorts",
    ],
    MARATHI: [
      "marathi general knowledge kids #shorts",
      "marathi mahiti facts #shorts",
      "marathi gk quiz #shorts",
      "space facts marathi #shorts",
    ],
    HINDI: [
      "kids general knowledge hindi #shorts",
      "abdul kalam motivational story hindi #shorts",
      "interesting world facts kids hindi #shorts",
      "solar system facts hindi #shorts",
    ],
  },
  "History & Heritage": {
    MARATHI: [
      "shivaji maharaj history marathi #shorts",
      "maharashtra forts story marathi #shorts",
      "sambhaji maharaj story marathi #shorts",
      "tanaji malusare marathi #shorts",
      "baji prabhu deshpande marathi #shorts",
      "raigad fort history marathi #shorts",
    ],
    HINDI: [
      "indian history stories kids hindi #shorts",
      "maharana pratap story hindi #shorts",
      "rani lakshmibai story hindi #shorts",
      "shivaji maharaj story hindi #shorts",
      "ashoka emperor history hindi #shorts",
    ],
    ENGLISH: [
      "indian history stories for kids #shorts",
      "ancient india heritage facts #shorts",
      "world history facts for kids #shorts",
      "ancient monuments india #shorts",
    ],
  },
  "Saints & Moral Stories": {
    MARATHI: [
      "sant tukaram story marathi #shorts",
      "sant dnyaneshwar story marathi #shorts",
      "marathi bodhkatha moral story #shorts",
      "sant namdev story marathi #shorts",
      "sant eknath story marathi #shorts",
      "samarth ramdas swami marathi #shorts",
    ],
    HINDI: [
      "gautam buddha moral story hindi #shorts",
      "kabir ke dohe kids hindi #shorts",
      "hindi moral story honesty kindness #shorts",
      "swami vivekananda story hindi #shorts",
      "guru nanak dev ji story hindi #shorts",
      "sant ravidas story hindi #shorts",
    ],
    ENGLISH: [
      "gautam buddha moral story kids #shorts",
      "honesty kindness moral story kids #shorts",
      "aesop fables moral story kids #shorts",
      "helping others moral story kids #shorts",
      "swami vivekananda story kids #shorts",
    ],
  },
  "Gods, Mythology & Ethics": {
    ENGLISH: [
      "hanuman story for kids #shorts",
      "ganesha animated story kids #shorts",
      "krishna moral story kids #shorts",
      "ramayana ethics story kids #shorts",
      "arjuna mahabharata story kids #shorts",
      "prahlad bhakti story kids #shorts",
    ],
    HINDI: [
      "bal hanuman story hindi #shorts",
      "bal krishna leela kids hindi #shorts",
      "bal ganesh story hindi #shorts",
      "ramayan moral story hindi #shorts",
      "shravan kumar story hindi #shorts",
    ],
    MARATHI: [
      "bal ganesh katha marathi #shorts",
      "ramayan story marathi #shorts",
      "krishna katha marathi #shorts",
      "hanuman katha marathi #shorts",
    ],
  },
  "Science, Nature & Curiosity": {
    ENGLISH: [
      "science facts for kids #shorts",
      "nature animal facts kids #shorts",
      "easy science experiment for kids #shorts",
      "human body facts for kids #shorts",
      "physics tricks for kids #shorts",
      "weather lightning rainbow kids #shorts",
      "plant growth science kids #shorts",
    ],
    MARATHI: [
      "science facts marathi #shorts",
      "vidnyan prayog marathi #shorts",
      "nisarg mahiti marathi #shorts",
    ],
    HINDI: [
      "science facts for kids hindi #shorts",
      "science experiment kids hindi #shorts",
      "animal facts kids hindi #shorts",
      "space science hindi #shorts",
    ],
  },
  "Good Manners, Discipline & Life Skills": {
    ENGLISH: [
      "good manners for kids #shorts",
      "good habits story for kids #shorts",
      "sharing caring kids story #shorts",
      "gratitude thank you kids #shorts",
      "respect elders story kids #shorts",
      "time management habits kids #shorts",
    ],
    MARATHI: [
      "changlya savayi marathi kids #shorts",
      "sanskar marathi story #shorts",
      "marathi chan chan goshti sanskar #shorts",
      "mula sathi changlya savayi marathi #shorts",
    ],
    HINDI: [
      "good habits for kids hindi #shorts",
      "good manners kids hindi #shorts",
      "achhi aadatein bachon ke liye #shorts",
      "sanskar moral story kids hindi #shorts",
      "discipline honesty story kids hindi #shorts",
    ],
  },
  "Storytelling, Folk Tales & Culture": {
    ENGLISH: [
      "panchatantra story kids english #shorts",
      "akbar birbal story english #shorts",
      "tenali rama story kids #shorts",
      "bedtime moral fable kids #shorts",
      "clever rabbit moral story #shorts",
      "lion and mouse story kids #shorts",
    ],
    MARATHI: [
      "marathi goshti kids #shorts",
      "panchatantra story marathi #shorts",
      "akbar birbal marathi #shorts",
      "aaji chya goshti marathi #shorts",
    ],
    HINDI: [
      "panchatantra hindi kahani #shorts",
      "akbar birbal story hindi #shorts",
      "tenali rama story hindi #shorts",
      "dadima ki kahani hindi #shorts",
    ],
  },
};

const SORT_MODES = ["", "CAM%3D", "CAI%3D"] as const;

const TOPIC_STOPWORDS = new Set([
  "story",
  "stories",
  "moral",
  "kids",
  "short",
  "shorts",
  "hindi",
  "marathi",
  "english",
  "video",
  "animated",
  "learn",
  "facts",
  "about",
  "their",
  "today",
  "child",
  "children",
  "kahani",
  "katha",
  "goshta",
  "motivational",
  "inspirational",
  "lesson",
  "amazing",
]);

export function extractPrimaryTopicKey(title: string): string {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !TOPIC_STOPWORDS.has(w));

  const joined = words.join(" ");
  const knownEntities = [
    "vivekananda",
    "tukaram",
    "dnyaneshwar",
    "buddha",
    "siddhartha",
    "kabir",
    "shivaji",
    "sambhaji",
    "hanuman",
    "ganesh",
    "ganesha",
    "krishna",
    "ramayan",
    "birbal",
    "akbar",
    "tenali",
    "panchatantra",
    "kalam",
    "planet",
    "planets",
    "moon",
    "space",
  ];
  for (const entity of knownEntities) {
    if (joined.includes(entity)) return entity;
  }
  return words[0] ?? "general";
}

export function diversifyFeedOrder<
  T extends { externalId: string; title: string; theme?: string }
>(items: T[], maxPerTopic = 6): T[] {
  const topicBuckets = new Map<string, T[]>();
  const overflow: T[] = [];
  for (const item of items) {
    const isGenericFallback =
      !item.title ||
      (item.theme && item.title.trim() === `${item.theme} Short`);
    const key = isGenericFallback
      ? `unique-${item.externalId}`
      : extractPrimaryTopicKey(item.title);
    const list = topicBuckets.get(key) ?? [];
    if (list.length < maxPerTopic) {
      list.push(item);
      topicBuckets.set(key, list);
    } else {
      overflow.push(item);
    }
  }

  const queues = Array.from(topicBuckets.values()).sort(
    () => Math.random() - 0.5
  );
  const result: T[] = [];
  let added = true;
  while (added) {
    added = false;
    for (const q of queues) {
      const next = q.shift();
      if (next) {
        result.push(next);
        added = true;
      }
    }
  }
  return [...result, ...overflow];
}

// Per-Lambda memory cache + single-flight lock + shared Supabase LiveDiscoveryPool cache
interface CachedPoolEntry {
  fetchedAt: number;
  items: LiveShortItem[];
}

const memPoolCache = new Map<string, CachedPoolEntry>();

export function clearLiveDiscoveryMemoryCache(cacheKey?: string) {
  if (cacheKey) {
    memPoolCache.delete(cacheKey);
  } else {
    memPoolCache.clear();
  }
}
const inFlightRefreshes = new Map<string, Promise<LiveShortItem[]>>();
const MEM_TTL_MS = 5 * 60 * 1000;
const DB_POOL_TTL_MS = 30 * 60 * 1000;
const MAX_POOL_ITEMS = 90;

function extractRunsText(field: unknown): string {
  if (!field || typeof field !== "object") return "";
  const obj = field as Record<string, unknown>;
  if (typeof obj.simpleText === "string") return obj.simpleText;
  if (Array.isArray(obj.runs)) {
    return obj.runs
      .map((r) =>
        r &&
        typeof r === "object" &&
        typeof (r as Record<string, unknown>).text === "string"
          ? String((r as Record<string, unknown>).text)
          : ""
      )
      .join("")
      .trim();
  }
  return "";
}

export function extractShortsFromHtml(
  html: string,
  theme: string,
  language: string,
  defaultCreatorName = "YouTube Shorts"
): LiveShortItem[] {
  const candidates = new Map<string, LiveShortItem>();
  const match = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);

  if (match?.[1]) {
    try {
      const root = JSON.parse(match[1]) as unknown;
      const walk = (node: unknown) => {
        if (!node || typeof node !== "object") return;
        if (Array.isArray(node)) {
          for (const item of node) walk(item);
          return;
        }
        const obj = node as Record<string, unknown>;

        const nav =
          obj.navigationEndpoint && typeof obj.navigationEndpoint === "object"
            ? (obj.navigationEndpoint as Record<string, unknown>)
            : undefined;
        const onTap =
          obj.onTap && typeof obj.onTap === "object"
            ? (obj.onTap as Record<string, unknown>)
            : undefined;
        const innertube =
          onTap?.innertubeCommand && typeof onTap.innertubeCommand === "object"
            ? (onTap.innertubeCommand as Record<string, unknown>)
            : undefined;

        const rwe = (nav?.reelWatchEndpoint ??
          innertube?.reelWatchEndpoint) as
          | Record<string, unknown>
          | undefined;

        if (rwe) {
          const videoId =
            typeof rwe.videoId === "string" ? rwe.videoId : undefined;

          if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) {
            let title =
              extractRunsText(obj.title) ||
              extractRunsText(obj.headline) ||
              "";

            if (
              !title &&
              obj.overlayMetadata &&
              typeof obj.overlayMetadata === "object"
            ) {
              const om = obj.overlayMetadata as Record<string, unknown>;
              const pt = om.primaryText as Record<string, unknown> | undefined;
              if (typeof pt?.content === "string") title = pt.content;
            }
            if (!title && typeof obj.accessibilityText === "string") {
              title = obj.accessibilityText.replace(/,\s*[\d.,KMB]+\s*views?.*$/i, "").trim();
            }
            if (
              !title &&
              obj.accessibility &&
              typeof obj.accessibility === "object"
            ) {
              const acc = obj.accessibility as Record<string, unknown>;
              const data = acc.accessibilityData as
                | Record<string, unknown>
                | undefined;
              if (typeof data?.label === "string") title = data.label;
            }

            const creator =
              extractRunsText(obj.longBylineText) ||
              extractRunsText(obj.shortBylineText) ||
              extractRunsText(obj.ownerText) ||
              defaultCreatorName;

            let isVertical = true;
            const thumbObj = rwe.thumbnail as
              | { thumbnails?: Array<{ width?: number; height?: number }> }
              | undefined;
            const firstThumb = thumbObj?.thumbnails?.[0];
            if (
              typeof firstThumb?.width === "number" &&
              typeof firstThumb?.height === "number" &&
              firstThumb.width > firstThumb.height
            ) {
              isVertical = false;
            }

            if (isVertical && !candidates.has(videoId)) {
              candidates.set(videoId, {
                id: `live-yt-${videoId}`,
                platform: "YOUTUBE",
                externalId: videoId,
                sourceUrl: `https://www.youtube.com/shorts/${videoId}`,
                embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
                title: title.trim() || `${theme} Short`,
                creatorName: creator.trim() || defaultCreatorName,
                theme,
                language,
                ageGroup: "6-12",
                durationSeconds: 45,
                isLiveDiscovered: true,
              });
            }
          }
        }

        for (const val of Object.values(obj)) {
          if (val && typeof val === "object") walk(val);
        }
      };
      walk(root);
    } catch {
      // Fallback regex below
    }
  }

  if (candidates.size === 0) {
    const regex = /"reelWatchEndpoint":\{"videoId":"([A-Za-z0-9_-]{11})"/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(html)) !== null) {
      const videoId = m[1];
      if (!candidates.has(videoId)) {
        candidates.set(videoId, {
          id: `live-yt-${videoId}`,
          platform: "YOUTUBE",
          externalId: videoId,
          sourceUrl: `https://www.youtube.com/shorts/${videoId}`,
          embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
          title: `${theme} Short`,
          creatorName: "YouTube Shorts",
          theme,
          language,
          ageGroup: "6-12",
          durationSeconds: 45,
          isLiveDiscovered: true,
        });
      }
    }
  }

  return Array.from(candidates.values());
}

async function fetchLiveShortsForQuery(
  query: string,
  sp: string,
  theme: string,
  language: string
): Promise<LiveShortItem[]> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const spParam = sp ? `&sp=${sp}` : "";
    const filteredQuery = `${query} -podcast -movie -review -trailer -mystery -boxoffice`;
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(filteredQuery)}&hl=en&gl=IN${spParam}`,
      {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
          Cookie: "CONSENT=YES+cb; SOCS=CAI",
        },
      }
    );
    clearTimeout(timer);
    if (!res.ok) return [];

    const html = await res.text();
    const htmlItems = extractShortsFromHtml(html, theme, language).slice(0, 20);
    if (htmlItems.length >= 4 || !isYouTubeApiConfigured()) {
      return htmlItems;
    }

    const apiItems = await searchYouTubeShortsViaApi({
      query: filteredQuery,
      maxResults: 15,
      theme,
      language,
    });
    if (apiItems.length === 0) return htmlItems;

    const seen = new Set(htmlItems.map((i) => i.externalId));
    return [
      ...htmlItems,
      ...apiItems.filter((i) => !seen.has(i.externalId)),
    ].slice(0, 20);
  } catch {
    if (isYouTubeApiConfigured()) {
      return searchYouTubeShortsViaApi({
        query: `${query} -podcast -movie -review -trailer -mystery -boxoffice`,
        maxResults: 15,
        theme,
        language,
      });
    }
    return [];
  }
}

async function getSharedPoolForTheme(
  themes: string[],
  allowedLanguages: string[],
  forceExpand: boolean
): Promise<LiveShortItem[]> {
  const poolKey = `v2::${[...themes].sort().join("|")}::${[...allowedLanguages].sort().join("|")}`;

  // 1. Check fast per-Lambda memory cache
  if (!forceExpand) {
    const mem = memPoolCache.get(poolKey);
    if (mem && Date.now() - mem.fetchedAt < MEM_TTL_MS && mem.items.length > 0) {
      return mem.items;
    }
  }

  // 2. Check shared Supabase LiveDiscoveryPool across all Vercel instances
  let existingPoolItems: LiveShortItem[] = [];
  try {
    const dbRow = await prisma.liveDiscoveryPool.findUnique({
      where: { cacheKey: poolKey },
    });
    if (dbRow) {
      const parsed = JSON.parse(dbRow.itemsJson) as LiveShortItem[];
      if (Array.isArray(parsed)) existingPoolItems = parsed;

      const isFresh = Date.now() - dbRow.updatedAt.getTime() < DB_POOL_TTL_MS;
      if (!forceExpand && isFresh && existingPoolItems.length >= 16) {
        memPoolCache.set(poolKey, {
          fetchedAt: Date.now(),
          items: existingPoolItems,
        });
        return existingPoolItems;
      }
    }
  } catch {
    // Non-fatal: continue with live fetch
  }

  // 3. Single-flight deduplication so concurrent users share 1 YouTube fetch instead of N
  const inflight = inFlightRefreshes.get(poolKey);
  if (inflight) {
    return inflight;
  }

  const refreshPromise = (async () => {
    const allQueryJobs: Array<{
      query: string;
      sp: string;
      theme: string;
      language: string;
    }> = [];

    for (const theme of themes) {
      const langMap = THEME_QUERIES[theme] ?? {
        ENGLISH: [`${theme} kids #shorts`],
      };
      for (const lang of allowedLanguages) {
        const list = langMap[lang] ?? [];
        for (const q of list) {
          for (const sp of SORT_MODES) {
            allQueryJobs.push({ query: q, sp, theme, language: lang });
          }
        }
      }
    }

    const picked = allQueryJobs.sort(() => Math.random() - 0.5).slice(0, 4);
    const batches = await Promise.all(
      picked.map((j) =>
        fetchLiveShortsForQuery(j.query, j.sp, j.theme, j.language)
      )
    );

    const mergedMap = new Map<string, LiveShortItem>();
    for (const item of batches.flat()) {
      if (hasDisallowedScript(`${item.title} ${item.creatorName}`, allowedLanguages)) {
        continue;
      }
      mergedMap.set(item.externalId, item);
    }
    for (const prevItem of existingPoolItems) {
      if (
        !mergedMap.has(prevItem.externalId) &&
        !hasDisallowedScript(`${prevItem.title} ${prevItem.creatorName}`, allowedLanguages)
      ) {
        mergedMap.set(prevItem.externalId, prevItem);
      }
    }

    const mergedList = Array.from(mergedMap.values()).slice(0, MAX_POOL_ITEMS);

    if (mergedList.length > 0) {
      memPoolCache.set(poolKey, {
        fetchedAt: Date.now(),
        items: mergedList,
      });
      // Save back into shared Supabase cache asynchronously
      prisma.liveDiscoveryPool
        .upsert({
          where: { cacheKey: poolKey },
          update: { itemsJson: JSON.stringify(mergedList) },
          create: { cacheKey: poolKey, itemsJson: JSON.stringify(mergedList) },
        })
        .catch(() => {});
    }

    return mergedList;
  })().finally(() => {
    inFlightRefreshes.delete(poolKey);
  });

  inFlightRefreshes.set(poolKey, refreshPromise);
  return refreshPromise;
}

export async function discoverFilteredLiveShorts(params: {
  themes: string[];
  allowedLanguages: string[];
  allowedPlatforms: string[];
  schedule: ScheduleFilterConfig | null;
  blockRules: ActiveBlockRule[];
  disallowedExternalIds: Set<string>;
  excludeIds?: Set<string>;
  limit?: number;
}): Promise<{ items: LiveShortItem[]; safetyFilteredCount: number }> {
  const {
    themes,
    allowedLanguages,
    allowedPlatforms,
    schedule,
    blockRules,
    disallowedExternalIds,
    excludeIds = new Set<string>(),
    limit = 16,
  } = params;

  if (allowedPlatforms.length > 0 && !allowedPlatforms.includes("YOUTUBE")) {
    return { items: [], safetyFilteredCount: 0 };
  }

  const targetThemes =
    themes.length > 0 ? themes : ["Knowledge & General Awareness"];
  const targetLangs =
    allowedLanguages.length > 0
      ? allowedLanguages
      : ["ENGLISH", "MARATHI", "HINDI"];

  const combinedRules: ActiveBlockRule[] = [
    ...blockRules,
    ...DEFAULT_SAFETY_BLOCK_KEYWORDS.map((kw, idx) => ({
      id: `builtin-safety-${idx}`,
      ruleType: "KEYWORD",
      value: kw,
      reason: "Built-in child safety keyword filter",
      isActive: true,
    })),
  ];

  const filterCandidates = (pool: LiveShortItem[]) => {
    const filtered: LiveShortItem[] = [];
    let blockedCount = 0;

    for (const item of pool) {
      if (
        disallowedExternalIds.has(item.externalId) ||
        excludeIds.has(item.id) ||
        excludeIds.has(item.externalId)
      ) {
        blockedCount++;
        continue;
      }

      if (hasDisallowedScript(`${item.title} ${item.creatorName}`, targetLangs)) {
        blockedCount++;
        continue;
      }

      const evalRes = evaluateVideoEligibility(
        {
          ...item,
          approvalStatus: "APPROVED",
          tags: `${item.theme},${item.language},live-short`,
        },
        schedule,
        combinedRules
      );

      if (!evalRes.eligible) {
        blockedCount++;
        continue;
      }

      filtered.push(item);
    }

    return { filtered, blockedCount };
  };

  // First try shared cached pool (0 YouTube calls!)
  let pool = await getSharedPoolForTheme(targetThemes, targetLangs, false);
  let { filtered, blockedCount } = filterCandidates(pool);

  // Only hit YouTube again if user has already watched almost all items in the shared pool
  if (filtered.length < 6) {
    pool = await getSharedPoolForTheme(targetThemes, targetLangs, true);
    ({ filtered, blockedCount } = filterCandidates(pool));
  }

  const diversified = diversifyFeedOrder(filtered, 2).slice(0, limit);
  return { items: diversified, safetyFilteredCount: blockedCount };
}
