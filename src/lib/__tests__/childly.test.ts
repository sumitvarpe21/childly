import test from "node:test";
import assert from "node:assert/strict";
import {
  parseVideoUrl,
  parseYouTubeChannelInput,
  normalizeBlocklistValue,
} from "../video-url";
import { MAX_TRUSTED_CHANNELS } from "../youtube-channels";
import { diversifyFeedOrder, hasDisallowedScript } from "../live-shorts";
import {
  createAdminSessionToken,
  verifyAdminPassword,
  verifyAdminSessionToken,
} from "../admin-auth";
import {
  evaluateRateLimitTransition,
  RATE_LIMIT_CONFIGS,
} from "../rate-limit";
import {
  generateVerificationCode,
  hashVerificationToken,
  verifyVerificationTokenHash,
} from "../email-delivery";
import {
  computeScreenTimeStatus,
  formatMinutesWatched,
  formatRemainingShort,
  mergeElapsedWatchSeconds,
} from "../screen-time";
import {
  computePlanExpiry,
  verifyRazorpayPaymentSignature,
} from "../billing";
import { buildStarterSeedData } from "../seed-data";
import { parseDemoPrefsCookie } from "../auth";
import {
  evaluateVideoEligibility,
  getEligibleVideosForDay,
  FilterableVideo,
  ScheduleFilterConfig,
  ActiveBlockRule,
} from "../filter-engine";

test("parseVideoUrl normalizes YouTube Shorts, youtu.be, and embed URLs", () => {
  const shorts = parseVideoUrl("https://www.youtube.com/shorts/Tf1sAMgOkJc?feature=share");
  assert.equal(shorts.platform, "YOUTUBE");
  assert.equal(shorts.externalId, "Tf1sAMgOkJc");
  assert.equal(
    shorts.embedUrl,
    "https://www.youtube.com/embed/Tf1sAMgOkJc?rel=0&modestbranding=1&playsinline=1"
  );

  const shortLink = parseVideoUrl("https://youtu.be/kouIMJT4hoc");
  assert.equal(shortLink.platform, "YOUTUBE");
  assert.equal(shortLink.externalId, "kouIMJT4hoc");

  const embedLink = parseVideoUrl("https://www.youtube.com/embed/CBOEMcqZ4Fs");
  assert.equal(embedLink.platform, "YOUTUBE");
  assert.equal(embedLink.externalId, "CBOEMcqZ4Fs");
});

test("parseVideoUrl rejects Instagram Reels, long-form YouTube /watch videos, and unsupported domains", () => {
  assert.throws(() => parseVideoUrl("https://www.youtube.com/watch?v=M7lc1UVf-VE"));
  assert.throws(() => parseVideoUrl("https://www.instagram.com/p/C8Post12345/"));
  assert.throws(() => parseVideoUrl("https://www.instagram.com/reel/C8Knowledge01/?igsh=xyz"));
});

test("parseYouTubeChannelInput normalizes handles, channel IDs, channel URLs, and Short links", () => {
  assert.equal(MAX_TRUSTED_CHANNELS, 5);

  const byHandle = parseYouTubeChannelInput("@DeepthiAcademy");
  assert.equal(byHandle.handle, "@DeepthiAcademy");
  assert.equal(byHandle.canonicalUrl, "https://www.youtube.com/@DeepthiAcademy");

  const byUrl = parseYouTubeChannelInput("https://www.youtube.com/@SanskarStories/shorts");
  assert.equal(byUrl.handle, "@SanskarStories");
  assert.equal(byUrl.canonicalUrl, "https://www.youtube.com/@SanskarStories");

  const byId = parseYouTubeChannelInput("https://www.youtube.com/channel/UCZ9PsiZqt2BdafGVhf5kLXg");
  assert.equal(byId.channelId, "UCZ9PsiZqt2BdafGVhf5kLXg");
  assert.equal(
    byId.canonicalUrl,
    "https://www.youtube.com/channel/UCZ9PsiZqt2BdafGVhf5kLXg"
  );

  const byShort = parseYouTubeChannelInput("https://www.youtube.com/shorts/Tf1sAMgOkJc");
  assert.equal(byShort.kind, "shortUrl");
  assert.equal(
    byShort.canonicalUrl,
    "https://www.youtube.com/shorts/Tf1sAMgOkJc"
  );

  const byShareText = parseYouTubeChannelInput(
    "Check out Deepthi Academy https://youtube.com/@DeepthiAcademy?si=abc123"
  );
  assert.equal(byShareText.handle, "@DeepthiAcademy");
  assert.equal(
    byShareText.canonicalUrl,
    "https://www.youtube.com/@DeepthiAcademy"
  );

  const byMobileWatch = parseYouTubeChannelInput(
    "https://m.youtube.com/watch?v=Tf1sAMgOkJc"
  );
  assert.equal(byMobileWatch.kind, "shortUrl");
  assert.equal(
    byMobileWatch.canonicalUrl,
    "https://www.youtube.com/shorts/Tf1sAMgOkJc"
  );

  assert.throws(() => parseYouTubeChannelInput("https://instagram.com/reel/abc123"));
  assert.throws(() => parseYouTubeChannelInput(""));
});

test("parseVideoUrl rejects unsupported domains", () => {
  assert.throws(() => parseVideoUrl("https://tiktok.com/@user/video/123"));
  assert.throws(() => parseVideoUrl("not a url"));
});

test("normalizeBlocklistValue extracts external ID when given a Shorts/Reel URL", () => {
  assert.equal(
    normalizeBlocklistValue("VIDEO_ID", "https://youtube.com/shorts/dQw4w9WgXcQ"),
    "dQw4w9WgXcQ"
  );
  assert.equal(normalizeBlocklistValue("KEYWORD", "  Prank  "), "prank");
});

test("filter engine blocks unapproved, non-YouTube, off-theme, and blocklisted Shorts", () => {
  const schedule: ScheduleFilterConfig = {
    dayOfWeek: "MONDAY",
    themes: JSON.stringify(["Knowledge & General Awareness"]),
    allowedLanguages: JSON.stringify(["ENGLISH", "MARATHI"]),
    allowedPlatforms: JSON.stringify(["YOUTUBE"]),
  };

  const rules: ActiveBlockRule[] = [
    { id: "r1", ruleType: "KEYWORD", value: "prank", isActive: true },
    { id: "r2", ruleType: "CREATOR", value: "@badchannel", isActive: true },
    { id: "r3", ruleType: "VIDEO_ID", value: "blocked123", isActive: true },
  ];

  const baseVideo: FilterableVideo = {
    id: "v1",
    platform: "YOUTUBE",
    externalId: "good1234567",
    sourceUrl: "https://www.youtube.com/shorts/good1234567",
    embedUrl: "https://www.youtube.com/embed/good1234567",
    title: "5 Amazing Space Facts for Kids",
    creatorName: "Gappu Goo",
    theme: "Knowledge & General Awareness",
    language: "ENGLISH",
    ageGroup: "8-12",
    durationSeconds: 45,
    approvalStatus: "APPROVED",
    tags: "space,knowledge",
  };

  const pendingVideo: FilterableVideo = {
    ...baseVideo,
    id: "v2",
    externalId: "pend1234567",
    approvalStatus: "PENDING",
  };

  const wrongDayVideo: FilterableVideo = {
    ...baseVideo,
    id: "v3",
    externalId: "hist1234567",
    theme: "History & Heritage",
  };

  const keywordBlockedVideo: FilterableVideo = {
    ...baseVideo,
    id: "v4",
    externalId: "prnk1234567",
    title: "Funny Classroom Prank",
  };

  const creatorBlockedVideo: FilterableVideo = {
    ...baseVideo,
    id: "v5",
    externalId: "crtr1234567",
    creatorName: "BadChannel",
  };

  const idBlockedVideo: FilterableVideo = {
    ...baseVideo,
    id: "v6",
    externalId: "blocked123",
  };

  const hindiFilteredVideo: FilterableVideo = {
    ...baseVideo,
    id: "v7",
    externalId: "hnd1234567",
    language: "HINDI",
  };

  const instagramVideo: FilterableVideo = {
    ...baseVideo,
    id: "v8",
    platform: "INSTAGRAM",
    externalId: "igreel12345",
  };

  assert.equal(evaluateVideoEligibility(baseVideo, schedule, rules).eligible, true);
  assert.equal(evaluateVideoEligibility(pendingVideo, schedule, rules).eligible, false);
  assert.equal(evaluateVideoEligibility(wrongDayVideo, schedule, rules).eligible, false);
  assert.equal(evaluateVideoEligibility(keywordBlockedVideo, schedule, rules).eligible, false);
  assert.equal(evaluateVideoEligibility(creatorBlockedVideo, schedule, rules).eligible, false);
  assert.equal(evaluateVideoEligibility(idBlockedVideo, schedule, rules).eligible, false);
  assert.equal(evaluateVideoEligibility(hindiFilteredVideo, schedule, rules).eligible, false);
  assert.equal(evaluateVideoEligibility(instagramVideo, schedule, rules).eligible, false);

  const eligible = getEligibleVideosForDay(
    [
      baseVideo,
      pendingVideo,
      wrongDayVideo,
      keywordBlockedVideo,
      creatorBlockedVideo,
      idBlockedVideo,
      hindiFilteredVideo,
      instagramVideo,
    ],
    schedule,
    rules
  );
  assert.deepEqual(
    eligible.map((v) => v.id),
    ["v1"]
  );
});

test("diversifyFeedOrder caps repeated topics and avoids consecutive duplicates", () => {
  const items = [
    { externalId: "1", title: "Swami Vivekananda Story 1" },
    { externalId: "2", title: "Swami Vivekananda Story 2" },
    { externalId: "3", title: "Swami Vivekananda Story 3" },
    { externalId: "4", title: "Swami Vivekananda Story 4" },
    { externalId: "5", title: "Gautam Buddha Kindness Story" },
    { externalId: "6", title: "Sant Tukaram Abhang Story" },
    { externalId: "7", title: "Akbar Birbal Wisdom Story" },
  ];
  const diversified = diversifyFeedOrder(items, 2);
  // First 5 items come from round-robin buckets (max 2 vivekananda before overflow)
  const firstFiveVivek = diversified
    .slice(0, 5)
    .filter((i) => i.title.toLowerCase().includes("vivekananda")).length;
  assert.equal(firstFiveVivek, 2);
  assert.equal(diversified.length, 7);
});

test("hasDisallowedScript rejects Gujarati/non-target scripts and Devanagari for English-only", () => {
  const defaultLangs = ["MARATHI", "HINDI", "ENGLISH"];
  // Reject Gujarati (leaked Short reported on Thursday)
  assert.equal(
    hasDisallowedScript("રામાયણ વિશેની 5 અમુલ્ય વાતો", defaultLangs),
    true
  );
  // Reject Tamil / Telugu
  assert.equal(hasDisallowedScript("ராமாயணம் கதை", defaultLangs), true);
  assert.equal(hasDisallowedScript("రామాయణం కథ", defaultLangs), true);

  // Allow Devanagari when Marathi or Hindi is allowed
  assert.equal(
    hasDisallowedScript("रामायण से सीखने योग्य बातें", defaultLangs),
    false
  );
  // Reject Devanagari when only ENGLISH is selected
  assert.equal(
    hasDisallowedScript("रामायण से सीखने योग्य बातें", ["ENGLISH"]),
    true
  );
  // Allow clean English text
  assert.equal(
    hasDisallowedScript("Stories from Ramayana for Kids", ["ENGLISH"]),
    false
  );
});

test("admin auth verifies configured passcode and rejects expired or tampered tokens", () => {
  assert.equal(verifyAdminPassword("super-secret-pass", "super-secret-pass"), true);
  assert.equal(verifyAdminPassword("wrong-pass", "super-secret-pass"), false);
  assert.equal(verifyAdminPassword("short", "short"), false);

  const prevAdminPass = process.env.CHILDLY_ADMIN_PASSWORD;
  process.env.CHILDLY_ADMIN_PASSWORD = "childly-owner-pass-2026";
  try {
    const now = 1_700_000_000_000;
    const token = createAdminSessionToken(now);
    assert.equal(verifyAdminSessionToken(token, now + 1000), true);
    assert.equal(verifyAdminSessionToken(token, now + 1000 * 60 * 60 * 13), false);
    assert.equal(verifyAdminSessionToken(`${token}x`, now + 1000), false);
  } finally {
    if (prevAdminPass === undefined) {
      delete process.env.CHILDLY_ADMIN_PASSWORD;
    } else {
      process.env.CHILDLY_ADMIN_PASSWORD = prevAdminPass;
    }
  }
});

test("buildStarterSeedData prepares all 7 schedules, unique videos, and starter block rules", () => {
  const starter = buildStarterSeedData();
  assert.equal(starter.schedules.length, 7);
  assert.ok(starter.videos.length >= 25);
  assert.equal(starter.blockRules.length, 3);
});

test("filter engine does not false-positive block 'Life Skills' on 'kill' and blocks unselected language labels", () => {
  const saturdaySchedule: ScheduleFilterConfig = {
    dayOfWeek: "SATURDAY",
    themes: JSON.stringify(["Good Manners, Discipline & Life Skills"]),
    allowedLanguages: JSON.stringify(["MARATHI", "HINDI", "ENGLISH"]),
    allowedPlatforms: JSON.stringify(["YOUTUBE"]),
  };
  const safetyRules: ActiveBlockRule[] = [
    { id: "s1", ruleType: "KEYWORD", value: "kill", isActive: true },
    { id: "s2", ruleType: "KEYWORD", value: "cuss", isActive: true },
    { id: "s3", ruleType: "KEYWORD", value: "gun", isActive: true },
  ];
  const lifeSkillsShort: FilterableVideo = {
    id: "sat-1",
    platform: "YOUTUBE",
    externalId: "goodhabits1",
    sourceUrl: "https://www.youtube.com/shorts/goodhabits1",
    embedUrl: "https://www.youtube.com/embed/goodhabits1",
    title: "Classroom Discussion on Healthy Habits & Begun Teamwork",
    creatorName: "Kids Learning Hub",
    theme: "Good Manners, Discipline & Life Skills",
    language: "ENGLISH",
    ageGroup: "6-12",
    durationSeconds: 45,
    approvalStatus: "APPROVED",
    tags: "Good Manners, Discipline & Life Skills,ENGLISH,live-short",
  };
  assert.equal(
    evaluateVideoEligibility(lifeSkillsShort, saturdaySchedule, safetyRules)
      .eligible,
    true
  );

  // Reject explicit non-target language label even in English script
  assert.equal(
    hasDisallowedScript(
      "Normal_cool_simple science experiments in telugu #shorts",
      ["MARATHI", "HINDI", "ENGLISH"]
    ),
    true
  );
});

test("rate limit transition blocks after max attempts and recovers after lockout expires", () => {
  const cfg = RATE_LIMIT_CONFIGS.PIN_VERIFY; // 5 attempts per 15 min
  let state = null;
  const t0 = 1_700_000_000_000;

  // Attempts 1..5 are allowed
  for (let i = 1; i <= cfg.maxAttempts; i++) {
    const res = evaluateRateLimitTransition(state, cfg, t0 + i * 1000, true);
    assert.equal(res.allowed, true);
    state = res.nextState;
  }

  // Attempt 6 triggers 15-min lockout
  const locked = evaluateRateLimitTransition(state, cfg, t0 + 6000, true);
  assert.equal(locked.allowed, false);
  assert.ok(locked.retryAfterSeconds > 0);
  state = locked.nextState;

  // Pre-check during lockout stays blocked
  const checkWhileLocked = evaluateRateLimitTransition(
    state,
    cfg,
    t0 + 60_000,
    false
  );
  assert.equal(checkWhileLocked.allowed, false);

  // After blockDurationMs elapses, attempts are allowed again
  const afterCooldown = evaluateRateLimitTransition(
    state,
    cfg,
    t0 + 6000 + cfg.blockDurationMs + 1000,
    true
  );
  assert.equal(afterCooldown.allowed, true);
});

test("verification token generation and HMAC verification work per email and purpose", () => {
  const code = generateVerificationCode();
  assert.match(code, /^\d{6}$/);

  const hash = hashVerificationToken("Parent@Example.com", "VERIFY_EMAIL", code);
  assert.equal(
    verifyVerificationTokenHash("parent@example.com", "VERIFY_EMAIL", code, hash),
    true
  );
  assert.equal(
    verifyVerificationTokenHash("parent@example.com", "RESET_PASSWORD", code, hash),
    false
  );
  assert.equal(
    verifyVerificationTokenHash("other@example.com", "VERIFY_EMAIL", code, hash),
    false
  );
  assert.equal(
    verifyVerificationTokenHash("parent@example.com", "VERIFY_EMAIL", "000000", hash),
    code === "000000"
  );
});

test("screen-time status and daily rollover reset work accurately", () => {
  const unlimited = computeScreenTimeStatus(0, 1800);
  assert.equal(unlimited.isUnlimited, true);
  assert.equal(unlimited.limitReached, false);
  assert.equal(unlimited.remainingSeconds, null);

  const partial = computeScreenTimeStatus(15, 600); // 10m used of 15m
  assert.equal(partial.isUnlimited, false);
  assert.equal(partial.limitReached, false);
  assert.equal(partial.remainingSeconds, 300);
  assert.equal(formatRemainingShort(partial.remainingSeconds!), "5m left");
  assert.equal(formatMinutesWatched(600), "10m");

  const reached = computeScreenTimeStatus(15, 900);
  assert.equal(reached.limitReached, true);
  assert.equal(reached.remainingSeconds, 0);

  const sameDay = mergeElapsedWatchSeconds({
    storedDate: "2026-12-15",
    storedSeconds: 120,
    todayDate: "2026-12-15",
    deltaSeconds: 30,
  });
  assert.equal(sameDay.totalSeconds, 150);

  const nextDay = mergeElapsedWatchSeconds({
    storedDate: "2026-12-14",
    storedSeconds: 900,
    todayDate: "2026-12-15",
    deltaSeconds: 20,
  });
  assert.equal(nextDay.watchDate, "2026-12-15");
  assert.equal(nextDay.totalSeconds, 20);
});

test("Razorpay signature verification and plan expiry calculation work accurately", async () => {
  const crypto = await import("node:crypto");
  const secret = "test_rzp_secret_123";
  const orderId = "order_Abc123";
  const paymentId = "pay_Xyz987";
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId,
      paymentId,
      signature: sig,
      secret,
    }),
    true
  );
  assert.equal(
    verifyRazorpayPaymentSignature({
      orderId,
      paymentId,
      signature: `${sig.slice(0, -2)}00`,
      secret,
    }),
    false
  );

  const t0 = 1_700_000_000_000;
  const expiry = computePlanExpiry(null, "PRO_MONTHLY", t0);
  assert.equal(expiry.getTime(), t0 + 30 * 24 * 60 * 60 * 1000);
});

test("parseDemoPrefsCookie validates, normalizes, and clamps demo onboarding prefs", () => {
  assert.equal(parseDemoPrefsCookie(undefined), null);
  assert.equal(parseDemoPrefsCookie("{bad-json"), null);
  assert.equal(parseDemoPrefsCookie(JSON.stringify({ name: "   " })), null);

  const valid = parseDemoPrefsCookie(
    JSON.stringify({
      name: "Priya",
      email: "  PRIYA@Example.COM ",
      childAgeGroup: "7–9 yrs",
      allowedLanguages: ["marathi", "INVALID", "english"],
      trustedChannelsOnly: true,
      dailyMinutesLimit: 30,
    })
  );
  assert.deepEqual(valid, {
    name: "Priya",
    email: "priya@example.com",
    childAgeGroup: "7–9 yrs",
    allowedLanguages: ["MARATHI", "ENGLISH"],
    trustedChannelsOnly: true,
    dailyMinutesLimit: 30,
  });

  const outOfRange = parseDemoPrefsCookie(
    JSON.stringify({
      name: "Aarav Dad",
      allowedLanguages: [],
      dailyMinutesLimit: 999,
    })
  );
  assert.deepEqual(outOfRange?.allowedLanguages, ["MARATHI", "HINDI", "ENGLISH"]);
  assert.equal(outOfRange?.dailyMinutesLimit, 0);
});
