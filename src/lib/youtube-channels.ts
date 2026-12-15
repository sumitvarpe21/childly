import {
  DEFAULT_SAFETY_BLOCK_KEYWORDS,
  extractShortsFromHtml,
  hasDisallowedScript,
  LiveShortItem,
} from "./live-shorts";
import { ActiveBlockRule, evaluateVideoEligibility, ScheduleFilterConfig } from "./filter-engine";
import { parseYouTubeChannelInput } from "./video-url";
import {
  isYouTubeApiConfigured,
  lookupYouTubeChannelViaApi,
  searchYouTubeShortsViaApi,
} from "./youtube-api";

export const MAX_TRUSTED_CHANNELS = 5;

export interface ResolvedYouTubeChannel {
  channelId: string | null;
  handle: string | null;
  channelTitle: string;
  channelUrl: string;
}

export interface StoredTrustedChannel {
  id: string;
  channelId: string | null;
  handle: string | null;
  channelTitle: string;
  channelUrl: string;
}

const YT_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Accept-Language": "en-US,en;q=0.9",
  Cookie: "CONSENT=YES+cb; SOCS=CAI",
};

const channelShortsCache = new Map<
  string,
  { fetchedAt: number; items: LiveShortItem[] }
>();
const CHANNEL_CACHE_TTL_MS = 10 * 60 * 1000;

/**
 * Resolves a YouTube @handle, channel URL, or Short URL into canonical channel metadata.
 */
export async function resolveYouTubeChannel(
  rawInput: string
): Promise<ResolvedYouTubeChannel> {
  const parsed = parseYouTubeChannelInput(rawInput);

  // If parent pasted a Short URL, first fetch oEmbed to get the creator's channel URL
  if (parsed.kind === "shortUrl") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.canonicalUrl)}&format=json`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (oembedRes.ok) {
        const meta = (await oembedRes.json()) as {
          author_name?: string;
          author_url?: string;
        };
        if (meta.author_url) {
          const inner = await resolveYouTubeChannel(meta.author_url);
          return {
            ...inner,
            channelTitle:
              inner.channelTitle !== "YouTube Channel"
                ? inner.channelTitle
                : meta.author_name || inner.channelTitle,
          };
        }
      }
    } catch {
      clearTimeout(timer);
    }
    throw new Error(
      "Could not resolve the channel from that Short link. Paste the channel URL or @handle directly."
    );
  }

  const targetShortsUrl = `${parsed.canonicalUrl.replace(/\/+$/, "")}/shorts`;
  let channelTitle = parsed.handle ?? parsed.channelId ?? "YouTube Channel";
  let channelId = parsed.channelId;
  let handle = parsed.handle;
  let canonicalUrl = parsed.canonicalUrl;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(targetShortsUrl, {
      signal: controller.signal,
      headers: YT_HEADERS,
    });
    clearTimeout(timer);

    if (res.status === 404) {
      throw new Error("YouTube channel not found. Check the URL or @handle.");
    }

    if (res.ok) {
      const html = await res.text();
      const ogTitle = html.match(/<meta property="og:title" content="([^"]+)"/i);
      const cidMatch = html.match(/"externalId":"(UC[a-zA-Z0-9_-]{20,})"/);
      const handleMatch = html.match(
        /https?:\/\/www\.youtube\.com\/(@[A-Za-z0-9._-]+)/
      );

      if (ogTitle?.[1]) {
        channelTitle = ogTitle[1].replace(/&amp;/g, "&").trim();
      }
      if (cidMatch?.[1]) {
        channelId = cidMatch[1];
      }
      if (!handle && handleMatch?.[1]) {
        handle = handleMatch[1];
      }
      if (handle) {
        canonicalUrl = `https://www.youtube.com/${handle}`;
      } else if (channelId) {
        canonicalUrl = `https://www.youtube.com/channel/${channelId}`;
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("not found")) {
      throw err;
    }
    // Keep parsed fallback if YouTube fetch timed out transiently
  }

  // Official YouTube Data API v3 fallback if HTML scrape timed out or omitted channelId
  if ((!channelId || channelTitle === "YouTube Channel") && isYouTubeApiConfigured()) {
    const apiMeta = await lookupYouTubeChannelViaApi({ handle, channelId });
    if (apiMeta) {
      channelId = apiMeta.channelId;
      handle = apiMeta.handle ?? handle;
      channelTitle = apiMeta.channelTitle;
      canonicalUrl = apiMeta.channelUrl;
    }
  }

  return {
    channelId,
    handle,
    channelTitle,
    channelUrl: canonicalUrl,
  };
}

async function fetchSingleChannelShorts(
  channel: StoredTrustedChannel,
  theme: string
): Promise<LiveShortItem[]> {
  const cacheKey = channel.channelUrl;
  const cached = channelShortsCache.get(cacheKey);
  if (cached && Date.now() - cached.fetchedAt < CHANNEL_CACHE_TTL_MS) {
    return cached.items;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      `${channel.channelUrl.replace(/\/+$/, "")}/shorts`,
      {
        signal: controller.signal,
        headers: YT_HEADERS,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return [];

    const html = await res.text();
    let extracted = extractShortsFromHtml(
      html,
      theme,
      "ENGLISH",
      channel.channelTitle
    ).slice(0, 30);

    if (extracted.length === 0 && channel.channelId && isYouTubeApiConfigured()) {
      extracted = await searchYouTubeShortsViaApi({
        channelId: channel.channelId,
        maxResults: 20,
        theme,
        language: "ENGLISH",
        defaultCreatorName: channel.channelTitle,
      });
    }

    if (extracted.length > 0) {
      channelShortsCache.set(cacheKey, {
        fetchedAt: Date.now(),
        items: extracted,
      });
    }
    return extracted;
  } catch {
    if (channel.channelId && isYouTubeApiConfigured()) {
      return searchYouTubeShortsViaApi({
        channelId: channel.channelId,
        maxResults: 20,
        theme,
        language: "ENGLISH",
        defaultCreatorName: channel.channelTitle,
      });
    }
    return [];
  }
}

/**
 * Fetches live Shorts directly from the parent's Trusted YouTube Channels (up to 5)
 * and applies parent blocklist & safety keyword filters.
 */
export async function fetchShortsForTrustedChannels(params: {
  channels: StoredTrustedChannel[];
  theme: string;
  allowedLanguages: string[];
  blockRules: ActiveBlockRule[];
  excludeIds?: Set<string>;
  limit?: number;
}): Promise<LiveShortItem[]> {
  const {
    channels,
    theme,
    allowedLanguages,
    blockRules,
    excludeIds = new Set<string>(),
    limit = 24,
  } = params;

  if (channels.length === 0) return [];

  const batches = await Promise.all(
    channels.slice(0, 20).map((ch) =>
      fetchSingleChannelShorts(ch, theme)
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

  const filterSchedule: ScheduleFilterConfig = {
    dayOfWeek: "TRUSTED",
    themes: JSON.stringify([theme]),
    allowedLanguages: JSON.stringify(["ENGLISH", "HINDI", "MARATHI"]),
    allowedPlatforms: JSON.stringify(["YOUTUBE"]),
  };

  // Interleave round-robin across the parent's trusted channels so one channel doesn't dominate
  const seen = new Set<string>();
  const results: LiveShortItem[] = [];
  const maxLen = Math.max(...batches.map((b) => b.length), 0);

  for (let i = 0; i < maxLen && results.length < limit; i++) {
    for (const batch of batches) {
      const item = batch[i];
      if (!item) continue;
      if (
        seen.has(item.externalId) ||
        excludeIds.has(item.id) ||
        excludeIds.has(item.externalId)
      ) {
        continue;
      }
      if (
        allowedLanguages.length > 0 &&
        hasDisallowedScript(
          `${item.title} ${item.creatorName}`,
          allowedLanguages
        )
      ) {
        continue;
      }

      const evalRes = evaluateVideoEligibility(
        {
          ...item,
          approvalStatus: "APPROVED",
          tags: `${item.theme},trusted-channel`,
        },
        filterSchedule,
        combinedRules
      );
      if (!evalRes.eligible) continue;

      seen.add(item.externalId);
      results.push({ ...item, theme });
      if (results.length >= limit) break;
    }
  }

  return results;
}
