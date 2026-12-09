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

const THEME_QUERIES: Record<string, Record<string, string[]>> = {
  "Knowledge & General Awareness": {
    ENGLISH: [
      "space facts for kids #shorts",
      "general knowledge quiz for kids #shorts",
      "amazing world facts for kids #shorts",
    ],
    MARATHI: [
      "marathi general knowledge kids #shorts",
      "marathi mahiti facts #shorts",
    ],
    HINDI: [
      "kids general knowledge hindi #shorts",
      "abdul kalam motivational story hindi #shorts",
    ],
  },
  "History & Heritage": {
    MARATHI: [
      "shivaji maharaj history marathi #shorts",
      "maharashtra forts story marathi #shorts",
      "sambhaji maharaj story marathi #shorts",
    ],
    HINDI: [
      "shivaji maharaj story hindi #shorts",
      "indian history stories kids hindi #shorts",
    ],
    ENGLISH: [
      "indian history stories for kids #shorts",
      "ancient india heritage facts #shorts",
    ],
  },
  "Saints & Moral Stories": {
    MARATHI: [
      "sant tukaram story marathi #shorts",
      "marathi moral story bodhkatha #shorts",
      "swami vivekananda story marathi #shorts",
    ],
    HINDI: [
      "swami vivekananda moral story hindi #shorts",
      "kabir ke dohe kids hindi #shorts",
      "hindi moral story kids #shorts",
    ],
    ENGLISH: [
      "moral stories for kids #shorts",
      "swami vivekananda story kids #shorts",
    ],
  },
  "Gods, Mythology & Ethics": {
    ENGLISH: [
      "hanuman story for kids #shorts",
      "ganesha animated story kids #shorts",
      "krishna moral story kids #shorts",
    ],
    HINDI: [
      "bal hanuman story hindi #shorts",
      "ramayan story for kids hindi #shorts",
    ],
    MARATHI: [
      "bal ganesh katha marathi #shorts",
      "ramayan story marathi #shorts",
    ],
  },
  "Science, Nature & Curiosity": {
    ENGLISH: [
      "science facts for kids #shorts",
      "nature animal facts kids #shorts",
      "easy science experiment for kids #shorts",
    ],
    MARATHI: [
      "science facts marathi #shorts",
      "vidnyan prayog marathi #shorts",
    ],
    HINDI: [
      "science facts for kids hindi #shorts",
      "science experiment kids hindi #shorts",
    ],
  },
  "Good Manners, Discipline & Life Skills": {
    ENGLISH: [
      "good manners for kids #shorts",
      "good habits story for kids #shorts",
      "kindness moral story kids #shorts",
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
      "bedtime moral story kids #shorts",
    ],
    MARATHI: [
      "marathi goshti kids #shorts",
      "panchatantra story marathi #shorts",
    ],
    HINDI: [
      "panchatantra hindi kahani #shorts",
      "akbar birbal story hindi #shorts",
    ],
  },
};

interface CachedPoolEntry {
  fetchedAt: number;
  items: LiveShortItem[];
}

const queryCache = new Map<string, CachedPoolEntry>();
const CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * Extracts vertical YouTube Shorts directly from ytInitialData without slow per-video oEmbed waterfalls.
 */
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

            // Confirm vertical aspect ratio when thumbnail dimensions are included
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
    const timer = setTimeout(() => controller.abort(), 3500);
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
      15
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

  const queryJobs: Array<{ query: string; theme: string; language: string }> =
    [];
  for (const theme of targetThemes) {
    const langMap = THEME_QUERIES[theme] ?? {
      ENGLISH: [`${theme} kids #shorts`],
    };
    for (const lang of targetLangs) {
      const list = langMap[lang];
      if (list && list.length > 0) {
        const picked = list[Math.floor(Math.random() * list.length)];
        queryJobs.push({ query: picked, theme, language: lang });
      }
    }
  }

  // Run up to 2 discovery queries concurrently for fast initial load
  const selectedJobs = queryJobs.sort(() => Math.random() - 0.5).slice(0, 2);
  const batches = await Promise.all(
    selectedJobs.map((j) =>
      fetchLiveShortsForQuery(j.query, j.theme, j.language)
    )
  );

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
  const filtered: LiveShortItem[] = [];
  let safetyFilteredCount = 0;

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

    filtered.push(item);
    if (filtered.length >= limit) break;
  }

  return { items: filtered, safetyFilteredCount };
}
