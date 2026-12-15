import type { LiveShortItem } from "./live-shorts";

const YT_DATA_API_BASE = "https://www.googleapis.com/youtube/v3";

export function isYouTubeApiConfigured(): boolean {
  return Boolean(process.env.YOUTUBE_API_KEY?.trim());
}

function getYouTubeApiKey(): string | null {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  return key || null;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

function mapRelevanceLanguage(language: string): string {
  switch (language.toUpperCase()) {
    case "MARATHI":
      return "mr";
    case "HINDI":
      return "hi";
    default:
      return "en";
  }
}

export async function searchYouTubeShortsViaApi(params: {
  query?: string;
  channelId?: string;
  maxResults?: number;
  theme: string;
  language: string;
  defaultCreatorName?: string;
}): Promise<LiveShortItem[]> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) return [];

  const {
    query,
    channelId,
    maxResults = 15,
    theme,
    language,
    defaultCreatorName = "YouTube Shorts",
  } = params;

  const qs = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoDuration: "short",
    videoEmbeddable: "true",
    safeSearch: "strict",
    regionCode: "IN",
    relevanceLanguage: mapRelevanceLanguage(language),
    maxResults: String(Math.max(1, Math.min(25, maxResults))),
    key: apiKey,
  });

  if (channelId) {
    qs.set("channelId", channelId);
    qs.set("order", "date");
  }
  if (query) {
    qs.set("q", query);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${YT_DATA_API_BASE}/search?${qs.toString()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];

    const data = (await res.json()) as {
      items?: Array<{
        id?: { videoId?: string };
        snippet?: { title?: string; channelTitle?: string };
      }>;
    };

    const items: LiveShortItem[] = [];
    for (const entry of data.items ?? []) {
      const videoId = entry.id?.videoId;
      if (!videoId || !/^[A-Za-z0-9_-]{11}$/.test(videoId)) continue;
      items.push({
        id: `live-yt-${videoId}`,
        platform: "YOUTUBE",
        externalId: videoId,
        sourceUrl: `https://www.youtube.com/shorts/${videoId}`,
        embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
        title: decodeBasicEntities(entry.snippet?.title || `${theme} Short`),
        creatorName: decodeBasicEntities(
          entry.snippet?.channelTitle || defaultCreatorName
        ),
        theme,
        language,
        ageGroup: "6-12",
        durationSeconds: 45,
        isLiveDiscovered: true,
      });
    }
    return items;
  } catch {
    return [];
  }
}

export async function lookupYouTubeChannelViaApi(params: {
  handle?: string | null;
  channelId?: string | null;
}): Promise<{
  channelId: string;
  handle: string | null;
  channelTitle: string;
  channelUrl: string;
} | null> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) return null;

  const qs = new URLSearchParams({
    part: "snippet",
    key: apiKey,
  });

  if (params.channelId) {
    qs.set("id", params.channelId);
  } else if (params.handle) {
    qs.set("forHandle", params.handle.replace(/^@/, ""));
  } else {
    return null;
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${YT_DATA_API_BASE}/channels?${qs.toString()}`, {
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;

    const data = (await res.json()) as {
      items?: Array<{
        id?: string;
        snippet?: { title?: string; customUrl?: string };
      }>;
    };
    const item = data.items?.[0];
    if (!item?.id) return null;

    const rawCustom = item.snippet?.customUrl?.trim();
    const normalizedHandle = rawCustom
      ? rawCustom.startsWith("@")
        ? rawCustom
        : `@${rawCustom}`
      : params.handle ?? null;

    return {
      channelId: item.id,
      handle: normalizedHandle,
      channelTitle: decodeBasicEntities(
        item.snippet?.title || normalizedHandle || item.id
      ),
      channelUrl: normalizedHandle
        ? `https://www.youtube.com/${normalizedHandle}`
        : `https://www.youtube.com/channel/${item.id}`,
    };
  } catch {
    return null;
  }
}
