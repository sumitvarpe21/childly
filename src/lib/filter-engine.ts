import { parseJsonStringArray } from "./constants";
import { normalizeBlocklistValue } from "./video-url";

export interface FilterableVideo {
  id: string;
  platform: string;
  externalId: string;
  sourceUrl: string;
  embedUrl: string;
  title: string;
  creatorName: string;
  theme: string;
  language: string;
  ageGroup: string;
  durationSeconds: number;
  approvalStatus: string;
  tags: string;
}

export interface ScheduleFilterConfig {
  dayOfWeek: string;
  themes: string; // JSON string or comma-separated
  allowedLanguages: string; // JSON string or comma-separated
  allowedPlatforms: string; // JSON string or comma-separated
  dailyClipLimitOverride?: number | null;
  description?: string | null;
}

export interface ActiveBlockRule {
  id: string;
  ruleType: string; // "VIDEO_ID" | "CREATOR" | "KEYWORD"
  value: string;
  reason?: string | null;
  isActive: boolean;
}

export interface FilterEvaluation {
  eligible: boolean;
  blockedByRules: ActiveBlockRule[];
  reasons: string[];
}

function normalizeCreator(name: string): string {
  return name.trim().toLowerCase().replace(/^@+/, "");
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeywordRule(text: string, kw: string): boolean {
  if (!text || !kw) return false;
  // For ASCII alphanumeric keywords/phrases, enforce word start so "kill" never matches "skills"
  if (/^[a-z0-9\s+_.-]+$/i.test(kw)) {
    const pattern = new RegExp(
      `(?:^|[^a-z0-9])${escapeRegExp(kw)}(?:s|es|ed|ing)?(?=$|[^a-z0-9])`,
      "i"
    );
    return pattern.test(text);
  }
  return text.includes(kw);
}

/**
 * Checks whether a single video passes all parent-controlled filters:
 * 1. Explicit approvalStatus === "APPROVED"
 * 2. Not matched by any active BlocklistRule (VIDEO_ID, CREATOR, KEYWORD)
 * 3. Matches today's scheduled themes, allowed languages, and allowed platforms
 */
export function evaluateVideoEligibility(
  video: FilterableVideo,
  schedule: ScheduleFilterConfig | null,
  blockRules: ActiveBlockRule[]
): FilterEvaluation {
  const reasons: string[] = [];
  const blockedByRules: ActiveBlockRule[] = [];

  // 1. Platform & Approval gate (YouTube Shorts only)
  if (video.platform.trim().toUpperCase() !== "YOUTUBE") {
    reasons.push(`Platform ${video.platform} is not supported (YouTube Shorts only)`);
  }
  if (video.approvalStatus !== "APPROVED") {
    reasons.push(`Approval status is ${video.approvalStatus} (must be APPROVED)`);
  }

  // 2. Blocklist rules (checked regardless of approval so parent UI can warn clearly)
  const activeRules = blockRules.filter((r) => r.isActive);
  const videoTitleLower = video.title.toLowerCase();
  const videoTagsLower = video.tags.toLowerCase();
  const videoCreatorNorm = normalizeCreator(video.creatorName);

  for (const rule of activeRules) {
    if (rule.ruleType === "VIDEO_ID") {
      const ruleId = normalizeBlocklistValue("VIDEO_ID", rule.value);
      if (
        ruleId.toLowerCase() === video.externalId.toLowerCase() ||
        ruleId.toLowerCase() === video.id.toLowerCase() ||
        rule.value.trim().toLowerCase() === video.sourceUrl.toLowerCase()
      ) {
        blockedByRules.push(rule);
        reasons.push(`Blocked by Video ID rule (${rule.value})`);
      }
    } else if (rule.ruleType === "CREATOR") {
      const ruleCreator = normalizeCreator(rule.value);
      if (
        ruleCreator &&
        (videoCreatorNorm === ruleCreator || videoCreatorNorm.includes(ruleCreator))
      ) {
        blockedByRules.push(rule);
        reasons.push(`Blocked creator (${rule.value})`);
      }
    } else if (rule.ruleType === "KEYWORD") {
      const kw = rule.value.trim().toLowerCase();
      if (
        kw &&
        (matchesKeywordRule(videoTitleLower, kw) ||
          matchesKeywordRule(videoTagsLower, kw) ||
          matchesKeywordRule(videoCreatorNorm, kw))
      ) {
        blockedByRules.push(rule);
        reasons.push(`Blocked keyword "${rule.value}"`);
      }
    }
  }

  // 3. Weekly schedule gate
  if (!schedule) {
    reasons.push("No schedule configured for this day");
  } else {
    const scheduledThemes = parseJsonStringArray(schedule.themes).map((t) =>
      t.toLowerCase()
    );
    const allowedLangs = parseJsonStringArray(schedule.allowedLanguages).map((l) =>
      l.toUpperCase()
    );
    const allowedPlatforms = parseJsonStringArray(schedule.allowedPlatforms).map(
      (p) => p.toUpperCase()
    );

    if (
      scheduledThemes.length === 0 ||
      !scheduledThemes.includes(video.theme.trim().toLowerCase())
    ) {
      reasons.push(`Theme "${video.theme}" is not scheduled for ${schedule.dayOfWeek}`);
    }

    if (
      allowedLangs.length > 0 &&
      !allowedLangs.includes(video.language.trim().toUpperCase())
    ) {
      reasons.push(`Language ${video.language} is filtered out for ${schedule.dayOfWeek}`);
    }

    if (
      allowedPlatforms.length > 0 &&
      !allowedPlatforms.includes(video.platform.trim().toUpperCase())
    ) {
      reasons.push(`Platform ${video.platform} is filtered out for ${schedule.dayOfWeek}`);
    }
  }

  return {
    eligible: reasons.length === 0,
    blockedByRules,
    reasons,
  };
}

/**
 * Returns only videos allowed for Kids Mode on the given schedule.
 */
export function getEligibleVideosForDay<T extends FilterableVideo>(
  videos: T[],
  schedule: ScheduleFilterConfig | null,
  blockRules: ActiveBlockRule[]
): T[] {
  return videos.filter(
    (video) => evaluateVideoEligibility(video, schedule, blockRules).eligible
  );
}
