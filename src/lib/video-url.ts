import { Platform } from "./constants";

export interface ParsedVideoUrl {
  platform: Platform;
  externalId: string;
  sourceUrl: string;
  embedUrl: string;
}

/**
 * Normalizes public YouTube Shorts and Instagram Reels URLs ONLY.
 * Long-form YouTube videos (/watch?v=...) and regular Instagram posts (/p/...) are rejected.
 */
export function parseVideoUrl(input: string): ParsedVideoUrl {
  const trimmed = input.trim();
  if (!trimmed) {
    throw new Error("Please provide a YouTube Shorts or Instagram Reel URL.");
  }

  let url: URL;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    url = new URL(withProtocol);
  } catch {
    throw new Error("Invalid URL format. Paste a YouTube Short or Instagram Reel link.");
  }

  const host = url.hostname.replace(/^www\./i, "").toLowerCase();
  const pathSegments = url.pathname.split("/").filter(Boolean);

  // YouTube Shorts ONLY: youtube.com/shorts/{id}, m.youtube.com/shorts/{id}, youtu.be/{id}, youtube.com/embed/{id}
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com" ||
    host === "youtu.be"
  ) {
    if (pathSegments[0] === "watch" || url.searchParams.has("v")) {
      throw new Error(
        "Long-form YouTube videos (/watch?v=...) are not allowed. Childly supports YouTube Shorts and Instagram Reels only."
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

    // Sanitize YouTube ID (usually 11 chars of [A-Za-z0-9_-])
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

  // Instagram Reels ONLY: instagram.com/reel/{shortcode}, instagram.com/reels/{shortcode}
  if (host === "instagram.com" || host === "m.instagram.com") {
    if (pathSegments[0] === "p") {
      throw new Error(
        "Regular Instagram posts (/p/...) are not allowed. Childly supports Instagram Reels (/reel/...) only."
      );
    }

    let shortcode = "";

    if (
      (pathSegments[0] === "reel" || pathSegments[0] === "reels") &&
      pathSegments[1]
    ) {
      shortcode = pathSegments[1];
    }

    shortcode = shortcode.replace(/[^A-Za-z0-9_-]/g, "");
    if (!shortcode || shortcode.length < 5) {
      throw new Error(
        "Could not extract a valid Instagram Reel shortcode. Use an instagram.com/reel/... link."
      );
    }

    return {
      platform: "INSTAGRAM",
      externalId: shortcode,
      sourceUrl: `https://www.instagram.com/reel/${shortcode}/`,
      embedUrl: `https://www.instagram.com/reel/${shortcode}/embed/`,
    };
  }

  throw new Error(
    "Only public YouTube Shorts (youtube.com/shorts/..., youtu.be/...) and Instagram Reels (instagram.com/reel/...) are supported."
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
    if (
      trimmed.includes("youtube.com") ||
      trimmed.includes("youtu.be") ||
      trimmed.includes("instagram.com")
    ) {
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
