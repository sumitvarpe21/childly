export const DAYS_OF_WEEK = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
] as const;

export type DayOfWeek = (typeof DAYS_OF_WEEK)[number];

export const CHARACTER_THEMES = [
  "Knowledge & General Awareness",
  "History & Heritage",
  "Saints & Moral Stories",
  "Gods, Mythology & Ethics",
  "Science, Nature & Curiosity",
  "Good Manners, Discipline & Life Skills",
  "Storytelling, Folk Tales & Culture",
] as const;

export type CharacterTheme = (typeof CHARACTER_THEMES)[number];

export const LANGUAGES = ["MARATHI", "HINDI", "ENGLISH"] as const;
export type Language = (typeof LANGUAGES)[number];

export const PLATFORMS = ["YOUTUBE", "INSTAGRAM"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const APPROVAL_STATUSES = ["APPROVED", "PENDING", "BLOCKED"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export const BLOCKLIST_RULE_TYPES = ["VIDEO_ID", "CREATOR", "KEYWORD"] as const;
export type BlocklistRuleType = (typeof BLOCKLIST_RULE_TYPES)[number];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
  SUNDAY: "Sunday",
};

export const DEFAULT_WEEKLY_MAP: Record<
  DayOfWeek,
  { themes: CharacterTheme[]; description: string }
> = {
  MONDAY: {
    themes: ["Knowledge & General Awareness"],
    description: "Start the week curious with fun facts, geography, and world awareness.",
  },
  TUESDAY: {
    themes: ["History & Heritage"],
    description: "Explore inspiring heroes, forts, monuments, and cultural heritage.",
  },
  WEDNESDAY: {
    themes: ["Saints & Moral Stories"],
    description: "Learn compassion, humility, and wisdom from great saints and parables.",
  },
  THURSDAY: {
    themes: ["Gods, Mythology & Ethics"],
    description: "Timeless stories of courage, truth, dharma, and kindness.",
  },
  FRIDAY: {
    themes: ["Science, Nature & Curiosity"],
    description: "Discover how nature, space, and everyday science work.",
  },
  SATURDAY: {
    themes: ["Good Manners, Discipline & Life Skills"],
    description: "Build daily habits, gratitude, teamwork, and respectful manners.",
  },
  SUNDAY: {
    themes: ["Storytelling, Folk Tales & Culture"],
    description: "Relax with joyful folk tales, Panchatantra fables, and regional culture.",
  },
};

const JS_DAY_TO_ENUM: DayOfWeek[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export function getDayOfWeekFromDate(date: Date = new Date()): DayOfWeek {
  return JS_DAY_TO_ENUM[date.getDay()];
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((v) => String(v).trim()).filter(Boolean);
    }
    return [];
  } catch {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
}
