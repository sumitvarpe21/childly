import {
  ActiveBlockRule,
  evaluateVideoEligibility,
  ScheduleFilterConfig,
} from "./filter-engine";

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

const DEFAULT_SAFETY_BLOCK_KEYWORDS = [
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
];

// Broad, diverse topic queries per theme & language so one figure never dominates
const THEME_QUERIES: Record<string, Record<string, string[]>> = {
  "Knowledge & General Awareness": {
    ENGLISH: [
      "space facts for kids #shorts",
      "general knowledge quiz for kids #shorts",
      "ocean facts for kids #shorts",
      "inventions history kids #shorts",
      "geography facts for kids #shorts",
    ],
    MARATHI: [
      "marathi general knowledge kids #shorts",
      "marathi mahiti facts #shorts",
      "marathi gk quiz #shorts",
    ],
    HINDI: [
      "kids general knowledge hindi #shorts",
      "abdul kalam motivational story hindi #shorts",
      "interesting world facts kids hindi #shorts",
    ],
  },
  "History & Heritage": {
    MARATHI: [
      "shivaji maharaj history marathi #shorts",
      "maharashtra forts story marathi #shorts",
      "sambhaji maharaj story marathi #shorts",
      "tanaji malusare marathi #shorts",
    ],
    HINDI: [
      "indian history stories kids hindi #shorts",
      "maharana pratap story hindi #shorts",
      "rani lakshmibai story hindi #shorts",
    ],
    ENGLISH: [
      "indian history stories for kids #shorts",
      "ancient india heritage facts #shorts",
      "world history facts for kids #shorts",
    ],
  },
  "Saints & Moral Stories": {
    MARATHI: [
      "sant tukaram story marathi #shorts",
      "sant dnyaneshwar story marathi #shorts",
      "marathi bodhkatha moral story #shorts",
      "sant namdev story marathi #shorts",
    ],
    HINDI: [
      "gautam buddha moral story hindi #shorts",
      "kabir ke dohe kids hindi #shorts",
      "hindi moral story honesty kindness #shorts",
      "swami vivekananda story hindi #shorts",
    ],
    ENGLISH: [
      "gautam buddha moral story kids #shorts",
      "honesty kindness moral story kids #shorts",
      "aesop fables moral story kids #shorts",
      "helping others moral story kids #shorts",
    ],
  },
  "Gods, Mythology & Ethics": {
    ENGLISH: [
      "hanuman story for kids #shorts",
      "ganesha animated story kids #shorts",
      "krishna moral story kids #shorts",
      "ramayana ethics story kids #shorts",
    ],
    HINDI: [
      "bal hanuman story hindi #shorts",
      "bal krishna leela kids hindi #shorts",
      "bal ganesh story hindi #shorts",
    ],
    MARATHI: [
      "bal ganesh katha marathi #shorts",
      "ramayan story marathi #shorts",
      "krishna katha marathi #shorts",
    ],
  },
  "Science, Nature & Curiosity": {
    ENGLISH: [
      "science facts for kids #shorts",
      "nature animal facts kids #shorts",
      "easy science experiment for kids #shorts",
      "human body facts for kids #shorts",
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
    ],
  },
  "Good Manners, Discipline & Life Skills": {
    ENGLISH: [
      "good manners for kids #shorts",
      "good habits story for kids #shorts",
      "sharing caring kids story #shorts",
      "gratitude thank you kids #shorts",
    ],
    MARATHI: [
      "changlya savayi marathi kids #shorts",
      "sanskar marathi story #shorts",
    ],
    HINDI: [
      "good habits for kids hindi #shorts",
      "good manners kids hindi #shorts",
    ],
  },
  "Storytelling, Folk Tales & Culture": {
    ENGLISH: [
      "panchatantra story kids english #shorts",
      "akbar birbal story english #shorts",
      "tenali rama story kids #shorts",
      "bedtime moral fable kids #shorts",
    ],
    MARATHI: [
      "marathi goshti kids #shorts",
      "panchatantra story marathi #shorts",
      "akbar birbal marathi #shorts",
    ],
    HINDI: [
      "panchatantra hindi kahani #shorts",
      "akbar birbal story hindi #shorts",
      "tenali rama story hindi #shorts",
    ],
  },
};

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

/**
 * Extracts a primary topic token from a title so we can limit duplicates and interleave topics.
 */
export function extractPrimaryTopicKey(title: string): string {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !TOPIC_STOPWORDS.has(w));

  // Recognize multi-mention figures first so variations cluster cleanly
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

/**
 * Caps any single topic to `maxPerTopic` items and interleaves items so consecutive Shorts
 * are never about the exact same topic/figure.
 */
export function diversifyFeedOrder<
  T extends { externalId: string; title: string; theme?: string }
>(items: T[], maxPerTopic = 2): T[] {
  const topicBuckets = new Map<string, T[]>();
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
    }
  }

  // Round-robin pick across topic buckets so consecutive items come from different topics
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
  return result;
}

interface CachedPoolEntry {
  fetchedAt: number;
  items: LiveShortItem[];
}

const queryCache = new Map<string, CachedPoolEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

function extractShortsFromHtml(
  html: string,
  theme: string,
  language: string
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

        if (
          obj.navigationEndpoint &&
          typeof obj.navigationEndpoint === "object"
        ) {
          const nav = obj.navigationEndpoint as Record<string, unknown>;
          const rwe = nav.reelWatchEndpoint as
            | Record<string, unknown>
            | undefined;
          const videoId =
            typeof rwe?.videoId === "string" ? rwe.videoId : undefined;

          if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) {
            let title = "";
            const headline = obj.headline as
              | Record<string, unknown>
              | undefined;
            if (typeof headline?.simpleText === "string") {
              title = headline.simpleText;
            }
            if (
              !title &&
              obj.overlayMetadata &&
              typeof obj.overlayMetadata === "object"
            ) {
              const om = obj.overlayMetadata as Record<string, unknown>;
              const pt = om.primaryText as Record<string, unknown> | undefined;
              if (typeof pt?.content === "string") title = pt.content;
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

            let isVertical = true;
            const thumbObj = rwe?.thumbnail as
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
  theme: string,
  language: string
): Promise<LiveShortItem[]> {
  const cacheKey = `${theme}::${language}::${query}`;
  const cached = queryCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.items;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3200);
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en&gl=IN`,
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
    const validItems = extractShortsFromHtml(html, theme, language).slice(
      0,
      20
    );
    if (validItems.length > 0) {
      queryCache.set(cacheKey, { fetchedAt: Date.now(), items: validItems });
    }
    return validItems;
  } catch {
    return [];
  }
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
    limit = 12,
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

  // Build full list of all diverse queries across scheduled themes & languages
  const allQueryJobs: Array<{
    query: string;
    theme: string;
    language: string;
  }> = [];
  for (const theme of targetThemes) {
    const langMap = THEME_QUERIES[theme] ?? {
      ENGLISH: [`${theme} kids #shorts`],
    };
    for (const lang of targetLangs) {
      const list = langMap[lang] ?? [];
      for (const q of list) {
        allQueryJobs.push({ query: q, theme, language: lang });
      }
    }
  }

  const shuffledJobs = allQueryJobs.sort(() => Math.random() - 0.5);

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

  const seen = new Set<string>();
  const collected: LiveShortItem[] = [];
  let safetyFilteredCount = 0;

  // Query in small parallel waves (up to 3 at a time, max 2 waves) until we gather enough unseen Shorts
  for (let offset = 0; offset < Math.min(shuffledJobs.length, 6); offset += 3) {
    const wave = shuffledJobs.slice(offset, offset + 3);
    const batches = await Promise.all(
      wave.map((j) => fetchLiveShortsForQuery(j.query, j.theme, j.language))
    );

    for (const item of batches.flat()) {
      if (seen.has(item.externalId)) continue;
      seen.add(item.externalId);

      if (
        disallowedExternalIds.has(item.externalId) ||
        excludeIds.has(item.id) ||
        excludeIds.has(item.externalId)
      ) {
        safetyFilteredCount++;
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
        safetyFilteredCount++;
        continue;
      }

      collected.push(item);
    }

    if (collected.length >= limit) break;
  }

  // Cap max 2 per topic & interleave so we never serve 3-5 videos of the same person in a row
  const diversified = diversifyFeedOrder(collected, 2).slice(0, limit);
  return { items: diversified, safetyFilteredCount };
}
