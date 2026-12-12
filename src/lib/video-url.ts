import { Platform } from "./constants";

export interface ParsedVideoUrl {
  platform: Platform;
  externalId: string;
  sourceUrl: string;
  embedUrl: string;
}

/**
 * Normalizes public YouTube Shorts URLs ONLY.
 * Long-form YouTube videos (/watch?v=...) and Instagram links are rejected.
 */
export function parseVideoUrl(input: string): ParsedVideoUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Please provide a YouTube Shorts URL.");
  }

  let url: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    url = new URL(withProtocol);
  } catch {
    throw new Error("Invalid URL format. Paste a YouTube Shorts link.");
  }

  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  const pathSegments = url.pathname.split("/").filter(Boolean);

  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com" ||
    host === "youtu.be"
  ) {
    if (pathSegments[0] === "watch" || url.searchParams.has("v")) {
      throw new Error(
        "Long-form YouTube videos (/watch?v=...) are not allowed. Childly supports YouTube Shorts only."
      );
    }

    let videoId = "";

    if (host === "youtu.be") {
      videoId = pathSegments[0] ?? "";
    } else if (pathSegments[0] === "shorts" && pathSegments[1]) {
      videoId = pathSegments[1];
    } else if (pathSegments[0] === "embed" && pathSegments[1]) {
      videoId = pathSegments[1];
    }

    videoId = videoId.replace(/[^A-Za-z0-9_-]/g, "");
    if (!videoId || videoId.length < 6) {
      throw new Error(
        "Could not extract a valid YouTube Shorts ID. Use a youtube.com/shorts/... link."
      );
    }

    return {
      platform: "YOUTUBE",
      externalId: videoId,
      sourceUrl: `https://www.youtube.com/shorts/${videoId}`,
      embedUrl: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1&playsinline=1`,
    };
  }

  throw new Error(
    "Only public YouTube Shorts (youtube.com/shorts/..., youtu.be/...) are supported."
  );
}

export interface ParsedYouTubeChannelInput {
  kind: "handle" | "channelId" | "custom" | "shortUrl";
  canonicalUrl: string;
  handle: string | null;
  channelId: string | null;
}

/**
 * Parses a YouTube channel URL, @handle, UC... channel ID, or YouTube Shorts link
 * so parents can easily add up to 5 trusted channels.
 */
export function parseYouTubeChannelInput(
  raw: string
): ParsedYouTubeChannelInput {
  let trimmed = raw.trim();
  if (!trimmed) {
    throw new Error(
      "Paste a YouTube channel link (e.g. youtube.com/@Channel) or @handle."
    );
  }

  // Extract URL if user pasted share text containing a URL (e.g. "Channel Name https://youtube.com/@...")
  const embeddedUrl = trimmed.match(/https?:\/\/[^\s]+/i);
  if (embeddedUrl?.[0]) {
    trimmed = embeddedUrl[0];
  }

  // Plain @handle input
  if (/^@[A-Za-z0-9._-]{2,50}$/.test(trimmed)) {
    const handle = trimmed;
    return {
      kind: "handle",
      canonicalUrl: `https://www.youtube.com/${handle}`,
      handle,
      channelId: null,
    };
  }

  // Plain UC... channel ID
  if (/^UC[A-Za-z0-9_-]{20,}$/.test(trimmed)) {
    return {
      kind: "channelId",
      canonicalUrl: `https://www.youtube.com/channel/${trimmed}`,
      handle: null,
      channelId: trimmed,
    };
  }

  let url: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    url = new URL(withProtocol);
  } catch {
    throw new Error(
      "Invalid format. Enter a @handle or YouTube channel URL (e.g. youtube.com/@Channel)."
    );
  }

  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  if (
    host !== "youtube.com" &&
    host !== "m.youtube.com" &&
    host !== "youtu.be"
  ) {
    throw new Error("Only YouTube channel URLs or @handles are supported.");
  }

  const segments = url.pathname
    .split("/")
    .filter(Boolean)
    .map((s) => {
      try {
        return decodeURIComponent(s);
      } catch {
        return s;
      }
    });
  if (segments.length === 0) {
    throw new Error("Paste a specific YouTube channel URL or @handle.");
  }

  if (segments[0].startsWith("@")) {
    const handle = segments[0];
    return {
      kind: "handle",
      canonicalUrl: `https://www.youtube.com/${handle}`,
      handle,
      channelId: null,
    };
  }

  if (segments[0] === "channel" && segments[1]?.startsWith("UC")) {
    return {
      kind: "channelId",
      canonicalUrl: `https://www.youtube.com/channel/${segments[1]}`,
      handle: null,
      channelId: segments[1],
    };
  }

  if ((segments[0] === "c" || segments[0] === "user") && segments[1]) {
    return {
      kind: "custom",
      canonicalUrl: `https://www.youtube.com/${segments[0]}/${segments[1]}`,
      handle: null,
      channelId: null,
    };
  }

  if (
    (segments[0] === "shorts" && segments[1]) ||
    (host === "youtu.be" && segments[0]) ||
    (segments[0] === "watch" && url.searchParams.get("v"))
  ) {
    const vid =
      host === "youtu.be"
        ? segments[0]
        : segments[0] === "watch"
          ? url.searchParams.get("v")!
          : segments[1];
    return {
      kind: "shortUrl",
      canonicalUrl: `https://www.youtube.com/shorts/${vid}`,
      handle: null,
      channelId: null,
    };
  }

  throw new Error(
    "Could not detect a YouTube channel. Use youtube.com/@handle, youtube.com/channel/UC..., or a Short URL."
  );
}

/**
 * Extracts a normalized ID when a parent pastes a full URL into a VIDEO_ID blocklist rule.
 */
export function normalizeBlocklistValue(
  ruleType: string,
  rawValue: string
): string {
  const trimmed = rawValue.trim();
  if (ruleType === "VIDEO_ID") {
    if (trimmed.includes("youtube.com") || trimmed.includes("youtu.be")) {
      try {
        return parseVideoUrl(trimmed).externalId;
      } catch {
        return trimmed;
      }
    }
    return trimmed;
  }
  return trimmed.toLowerCase();
}
