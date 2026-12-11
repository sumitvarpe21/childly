import { PrismaClient } from "@prisma/client";
import {
  DAYS_OF_WEEK,
  DEFAULT_WEEKLY_MAP,
  LANGUAGES,
  PLATFORMS,
} from "./constants";
import { parseVideoUrl } from "./video-url";

interface SeedVideoInput {
  url: string;
  title: string;
  creatorName: string;
  theme: string;
  language: "MARATHI" | "HINDI" | "ENGLISH";
  ageGroup: string;
  durationSeconds: number;
  approvalStatus: "APPROVED" | "PENDING" | "BLOCKED";
  tags: string;
}

export const INITIAL_SEED_VIDEOS: SeedVideoInput[] = [
  // MONDAY: Knowledge & General Awareness
  {
    url: "https://www.youtube.com/shorts/1Otg6C6nn_I",
    title: "10 Cool Facts About Space & Planets | General Knowledge for Kids",
    creatorName: "Adi Connection",
    theme: "Knowledge & General Awareness",
    language: "ENGLISH",
    ageGroup: "7-12",
    durationSeconds: 55,
    approvalStatus: "APPROVED",
    tags: "space,planets,general-knowledge,shorts",
  },
  {
    url: "https://www.youtube.com/shorts/3b76oaNGR04",
    title: "10 GK Questions About Planets for Kids",
    creatorName: "World of Dhiyara",
    theme: "Knowledge & General Awareness",
    language: "ENGLISH",
    ageGroup: "6-11",
    durationSeconds: 48,
    approvalStatus: "APPROVED",
    tags: "gk,planets,quiz,shorts",
  },
  {
    url: "https://www.youtube.com/shorts/CRbr0cnH2nE",
    title: "Why the Moon Has No Atmosphere? | Space GK Short",
    creatorName: "Deepthi Academy",
    theme: "Knowledge & General Awareness",
    language: "ENGLISH",
    ageGroup: "8-13",
    durationSeconds: 42,
    approvalStatus: "APPROVED",
    tags: "moon,atmosphere,gk,shorts",
  },
  {
    url: "https://www.youtube.com/shorts/juQ6BfKPexs",
    title: "Dr. APJ Abdul Kalam | Wings of Fire Inspirational Short",
    creatorName: "Storyrides",
    theme: "Knowledge & General Awareness",
    language: "HINDI",
    ageGroup: "8-14",
    durationSeconds: 54,
    approvalStatus: "APPROVED",
    tags: "abdul kalam,inspiration,hindi,knowledge",
  },

  // TUESDAY: History & Heritage
  {
    url: "https://www.youtube.com/shorts/Tf1sAMgOkJc",
    title: "शिवा काशीद कोण होता? पन्हाळगडातून शिवराय कसे निसटले?",
    creatorName: "Fakt Marathi",
    theme: "History & Heritage",
    language: "MARATHI",
    ageGroup: "8-14",
    durationSeconds: 58,
    approvalStatus: "APPROVED",
    tags: "shivaji maharaj,shiva kashid,panhalgad,marathi,history",
  },
  {
    url: "https://www.youtube.com/shorts/bb9uGFrGR9A",
    title: "एक क्षण, एक अंगरक्षक, एक राजा वाचला! जीवा महाला",
    creatorName: "Fakt Marathi",
    theme: "History & Heritage",
    language: "MARATHI",
    ageGroup: "8-14",
    durationSeconds: 54,
    approvalStatus: "APPROVED",
    tags: "jiva mahala,shivaji maharaj,pratapgad,marathi,heritage",
  },
  {
    url: "https://www.youtube.com/shorts/QM5hsvMpa_o",
    title: "सोळा वर्षांच्या शिवरायांनी चढला तोरण्याचा कडा! (तोरणा भाग 1)",
    creatorName: "Goshta Sangato",
    theme: "History & Heritage",
    language: "MARATHI",
    ageGroup: "7-14",
    durationSeconds: 56,
    approvalStatus: "APPROVED",
    tags: "torna fort,shivaji maharaj,swarajya,marathi",
  },
  {
    url: "https://www.youtube.com/shorts/NcFnp3wtOVE",
    title: "मायेचा अभेद्य बुरुज - शूर माता हिरकणी कथा",
    creatorName: "Learn Marathi",
    theme: "History & Heritage",
    language: "MARATHI",
    ageGroup: "6-13",
    durationSeconds: 52,
    approvalStatus: "APPROVED",
    tags: "hirkani,raigad,bravery,marathi,history",
  },
  {
    url: "https://www.youtube.com/shorts/D3YdVmZ_x-E",
    title: "हुबेहूब महाराजांसारखा दिसणारा मावळा | पावनखिंड",
    creatorName: "Goshta Sangato",
    theme: "History & Heritage",
    language: "MARATHI",
    ageGroup: "8-14",
    durationSeconds: 55,
    approvalStatus: "APPROVED",
    tags: "pavankhind,sacrifice,courage,marathi,history",
  },

  // WEDNESDAY: Saints & Moral Stories
  {
    url: "https://www.youtube.com/shorts/CBOEMcqZ4Fs",
    title: "Shivaji Maharaj & Sant Tukaram | शिवाजी महाराज और संत तुकाराम की भेंट",
    creatorName: "Historical Moments",
    theme: "Saints & Moral Stories",
    language: "HINDI",
    ageGroup: "7-14",
    durationSeconds: 52,
    approvalStatus: "APPROVED",
    tags: "sant tukaram,shivaji maharaj,saints,devotion",
  },
  {
    url: "https://www.youtube.com/shorts/dS5S5oXDHrM",
    title: "Swami Vivekananda Motivational Moral Story in Marathi",
    creatorName: "SnehAnkit Shorts",
    theme: "Saints & Moral Stories",
    language: "MARATHI",
    ageGroup: "7-14",
    durationSeconds: 50,
    approvalStatus: "APPROVED",
    tags: "vivekananda,moral story,marathi,saints",
  },
  {
    url: "https://www.youtube.com/shorts/dG_aQCm10Jc",
    title: "Motivational Story of Swami Vivekananda | Life Changing Hindi Kahani",
    creatorName: "Kahaniyaan",
    theme: "Saints & Moral Stories",
    language: "HINDI",
    ageGroup: "7-14",
    durationSeconds: 53,
    approvalStatus: "APPROVED",
    tags: "vivekananda,hindi,moral story,saints",
  },
  {
    url: "https://www.youtube.com/shorts/qNKp_XART0U",
    title: "Value Of Good Words | Moral Story for Kids",
    creatorName: "PunToon Kids Fun & Learn",
    theme: "Saints & Moral Stories",
    language: "ENGLISH",
    ageGroup: "5-11",
    durationSeconds: 46,
    approvalStatus: "APPROVED",
    tags: "good words,kindness,moral story,english",
  },
  {
    url: "https://www.youtube.com/shorts/K-Xgh64QQfY",
    title: "Siddhartha Ka Nyay | Gautam Buddha Moral Story on Compassion",
    creatorName: "Namaskara Kids",
    theme: "Saints & Moral Stories",
    language: "HINDI",
    ageGroup: "6-12",
    durationSeconds: 52,
    approvalStatus: "APPROVED",
    tags: "buddha,compassion,kindness,hindi,moral",
  },
  {
    url: "https://www.youtube.com/shorts/f8rSuXK_wP8",
    title: "Little Gautam Buddha & Injured Bird | Kindness Story",
    creatorName: "Somvanshi Divine Vibes",
    theme: "Saints & Moral Stories",
    language: "ENGLISH",
    ageGroup: "5-11",
    durationSeconds: 45,
    approvalStatus: "APPROVED",
    tags: "buddha,kindness,animals,moral",
  },
  {
    url: "https://www.youtube.com/shorts/PCguQ3nMv0g",
    title: "Gautam Buddha and the Angry Little Boy | Anger Control Lesson",
    creatorName: "Dream Kid",
    theme: "Saints & Moral Stories",
    language: "ENGLISH",
    ageGroup: "6-12",
    durationSeconds: 48,
    approvalStatus: "APPROVED",
    tags: "buddha,anger,patience,moral",
  },

  // THURSDAY: Gods, Mythology & Ethics
  {
    url: "https://www.youtube.com/shorts/Ta-e8dQribM",
    title: "Baby Hanuman Meets Lord Ram | Hanuman Story for Kids",
    creatorName: "sparkleroo",
    theme: "Gods, Mythology & Ethics",
    language: "ENGLISH",
    ageGroup: "5-11",
    durationSeconds: 48,
    approvalStatus: "APPROVED",
    tags: "hanuman,rama,devotion,mythology,english",
  },
  {
    url: "https://www.youtube.com/shorts/J2MLx4y-vPE",
    title: "Little Hanuman Short Story for Kids in English",
    creatorName: "Storytelling 24x7",
    theme: "Gods, Mythology & Ethics",
    language: "ENGLISH",
    ageGroup: "5-11",
    durationSeconds: 45,
    approvalStatus: "APPROVED",
    tags: "hanuman,courage,mythology,kids",
  },
  {
    url: "https://www.youtube.com/shorts/wxXMcGRIUUI",
    title: "Story of Ganesh | Animated Cartoon Stories for Kids",
    creatorName: "Mango Juniors",
    theme: "Gods, Mythology & Ethics",
    language: "ENGLISH",
    ageGroup: "5-11",
    durationSeconds: 54,
    approvalStatus: "APPROVED",
    tags: "ganesha,shiva,wisdom,ethics",
  },
  {
    url: "https://www.youtube.com/shorts/rvTW2UjSXaQ",
    title: "Krishna & Balram with Hanuman Ji | Devotional Kids Story",
    creatorName: "kukuTunes",
    theme: "Gods, Mythology & Ethics",
    language: "ENGLISH",
    ageGroup: "5-11",
    durationSeconds: 49,
    approvalStatus: "APPROVED",
    tags: "krishna,hanuman,friendship,ethics",
  },
  {
    url: "https://www.youtube.com/shorts/ewaSgHe7_iE",
    title: "The Story of Hanuman | Ramayan Short Story For Kids",
    creatorName: "Kahaniyaan",
    theme: "Gods, Mythology & Ethics",
    language: "HINDI",
    ageGroup: "6-12",
    durationSeconds: 52,
    approvalStatus: "APPROVED",
    tags: "hanuman,ramayan,hindi,ethics",
  },

  // FRIDAY: Science, Nature & Curiosity
  {
    url: "https://www.youtube.com/shorts/kouIMJT4hoc",
    title: "5 Amazing Space Facts for Kids!",
    creatorName: "Gappu Goo",
    theme: "Science, Nature & Curiosity",
    language: "ENGLISH",
    ageGroup: "6-12",
    durationSeconds: 48,
    approvalStatus: "APPROVED",
    tags: "space,science,curiosity,shorts",
  },
  {
    url: "https://www.youtube.com/shorts/yn_0iIjvOas",
    title: "Amazing Science Facts & Space Facts for Kids",
    creatorName: "VR Learning",
    theme: "Science, Nature & Curiosity",
    language: "ENGLISH",
    ageGroup: "7-12",
    durationSeconds: 49,
    approvalStatus: "APPROVED",
    tags: "science,nature,space,curiosity",
  },
  {
    url: "https://www.youtube.com/shorts/PsGaQdeV57E",
    title: "8 Amazing Planet Facts You Probably Didn't Know",
    creatorName: "Deepthi Academy",
    theme: "Science, Nature & Curiosity",
    language: "ENGLISH",
    ageGroup: "7-13",
    durationSeconds: 51,
    approvalStatus: "APPROVED",
    tags: "planets,astronomy,science,shorts",
  },
  {
    url: "https://www.youtube.com/shorts/q_-GHTn0ieM",
    title: "First Human on the Moon | Space Science Short",
    creatorName: "Brain Up Kids",
    theme: "Science, Nature & Curiosity",
    language: "ENGLISH",
    ageGroup: "6-12",
    durationSeconds: 44,
    approvalStatus: "APPROVED",
    tags: "moon,astronauts,science,kids",
  },

  // SATURDAY: Good Manners, Discipline & Life Skills
  {
    url: "https://www.youtube.com/shorts/2Zqo6Rk_bEw",
    title: "The Magic Words | Please, Thank You & Sorry for Kids",
    creatorName: "Nanamma Kathalu",
    theme: "Good Manners, Discipline & Life Skills",
    language: "ENGLISH",
    ageGroup: "5-10",
    durationSeconds: 43,
    approvalStatus: "APPROVED",
    tags: "magic words,good manners,politeness,kids",
  },
  {
    url: "https://www.youtube.com/shorts/Lz52NmepAnQ",
    title: "Say Thank You | Good Manners & Gratitude for Children",
    creatorName: "Kuveka learning hub",
    theme: "Good Manners, Discipline & Life Skills",
    language: "ENGLISH",
    ageGroup: "5-10",
    durationSeconds: 39,
    approvalStatus: "APPROVED",
    tags: "thank you,gratitude,good manners,habits",
  },
  {
    url: "https://www.youtube.com/shorts/KRf_u4tUoDo",
    title: "Help Mumma & Others | Good Manners Moral Story for Kids",
    creatorName: "Pippi Series",
    theme: "Good Manners, Discipline & Life Skills",
    language: "ENGLISH",
    ageGroup: "5-10",
    durationSeconds: 45,
    approvalStatus: "APPROVED",
    tags: "helping,good manners,responsibility,family",
  },

  // SUNDAY: Storytelling, Folk Tales & Culture
  {
    url: "https://www.youtube.com/shorts/5G4hDHUmbbU",
    title: "APJ Abdul Kalam Motivational Story in Hindi",
    creatorName: "LifeSpark Motivation",
    theme: "Storytelling, Folk Tales & Culture",
    language: "HINDI",
    ageGroup: "7-14",
    durationSeconds: 52,
    approvalStatus: "APPROVED",
    tags: "abdul kalam,storytelling,hindi,culture",
  },
  {
    url: "https://www.youtube.com/shorts/Ez2Fk9zV3FE",
    title: "Akbar & Birbal's Best Wisdom Story | Live in the Present",
    creatorName: "Genius English Stories",
    theme: "Storytelling, Folk Tales & Culture",
    language: "ENGLISH",
    ageGroup: "6-12",
    durationSeconds: 50,
    approvalStatus: "APPROVED",
    tags: "akbar birbal,wisdom,storytelling,english",
  },
  {
    url: "https://www.youtube.com/shorts/0VbSyy83gcg",
    title: "Akbar-Birbal Moral Stories for Kids | Animated Tale",
    creatorName: "Mango Juniors",
    theme: "Storytelling, Folk Tales & Culture",
    language: "ENGLISH",
    ageGroup: "5-11",
    durationSeconds: 54,
    approvalStatus: "APPROVED",
    tags: "akbar birbal,folktale,animated,english",
  },
  {
    url: "https://www.youtube.com/shorts/exVbK-fdoh4",
    title: "अकबर बीरबल | Akbar Birbal Popular Hindi Story for Kids",
    creatorName: "WowKidz",
    theme: "Storytelling, Folk Tales & Culture",
    language: "HINDI",
    ageGroup: "5-11",
    durationSeconds: 55,
    approvalStatus: "APPROVED",
    tags: "akbar birbal,hindi,storytelling,kids",
  },

  // UNAPPROVED / BLOCKED EXAMPLES
  {
    url: "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    title: "Extreme Street Prank Gone Wrong!",
    creatorName: "@noisypranks",
    theme: "History & Heritage",
    language: "ENGLISH",
    ageGroup: "8-12",
    durationSeconds: 32,
    approvalStatus: "BLOCKED",
    tags: "prank,loud,trolling",
  },
  {
    url: "https://www.youtube.com/shorts/ZZ5LpwO-An4",
    title: "Volcano Experiment Short (Pending Parent Review)",
    creatorName: "KidsLabDaily",
    theme: "Science, Nature & Curiosity",
    language: "ENGLISH",
    ageGroup: "6-12",
    durationSeconds: 44,
    approvalStatus: "PENDING",
    tags: "volcano,experiment,pending",
  },
  {
    url: "https://www.instagram.com/reel/C8Filtered99/",
    title: "Roast Battle Funny Memes Compilation",
    creatorName: "@memerush",
    theme: "Storytelling, Folk Tales & Culture",
    language: "HINDI",
    ageGroup: "8-12",
    durationSeconds: 30,
    approvalStatus: "APPROVED",
    tags: "roast,memes,slang",
  },
];

export function buildStarterSeedData() {
  const schedules = DAYS_OF_WEEK.map((day) => {
    const defaults = DEFAULT_WEEKLY_MAP[day];
    return {
      dayOfWeek: day,
      themes: JSON.stringify(defaults.themes),
      allowedLanguages: JSON.stringify([...LANGUAGES]),
      allowedPlatforms: JSON.stringify([...PLATFORMS]),
      description: defaults.description,
    };
  });

  const seenVideoKeys = new Set<string>();
  const videos = INITIAL_SEED_VIDEOS.flatMap((item) => {
    const parsed = parseVideoUrl(item.url);
    const key = `${parsed.platform}:${parsed.externalId}`;
    if (seenVideoKeys.has(key)) return [];
    seenVideoKeys.add(key);
    return [
      {
        platform: parsed.platform,
        externalId: parsed.externalId,
        sourceUrl: parsed.sourceUrl,
        embedUrl: parsed.embedUrl,
        title: item.title,
        creatorName: item.creatorName,
        theme: item.theme,
        language: item.language,
        ageGroup: item.ageGroup,
        durationSeconds: item.durationSeconds,
        approvalStatus: item.approvalStatus,
        tags: item.tags,
      },
    ];
  });

  const blockRules = [
    {
      ruleType: "KEYWORD",
      value: "prank",
      reason: "Block prank Shorts/Reels from Kids Mode",
      isActive: true,
    },
    {
      ruleType: "KEYWORD",
      value: "roast",
      reason: "Block roast/insult humor",
      isActive: true,
    },
    {
      ruleType: "CREATOR",
      value: "@noisypranks",
      reason: "Unfiltered prank channel",
      isActive: true,
    },
  ];

  return { schedules, videos, blockRules };
}

/**
 * Seeds weekly schedules, starter Shorts, and starter blocklist rules for a specific parentId
 * (or parentId = null for the default public Kids Mode starter feed).
 */
export async function seedScope(
  prisma: PrismaClient,
  parentId: string | null,
  resetCatalog = false
) {
  if (resetCatalog) {
    await prisma.watchLog.deleteMany({ where: { parentId } });
    await prisma.video.deleteMany({ where: { parentId } });
    await prisma.weeklySchedule.deleteMany({ where: { parentId } });
    await prisma.blocklistRule.deleteMany({ where: { parentId } });
  }

  const starter = buildStarterSeedData();

  // Weekly schedules
  const existingSchedules = await prisma.weeklySchedule.findMany({
    where: { parentId },
    select: { dayOfWeek: true },
  });
  const existingDays = new Set(existingSchedules.map((s) => s.dayOfWeek));

  const missingSchedules = starter.schedules.filter(
    (s) => !existingDays.has(s.dayOfWeek)
  );
  if (missingSchedules.length > 0) {
    await prisma.weeklySchedule.createMany({
      data: missingSchedules.map((s) => ({
        parentId,
        ...s,
      })),
    });
  }

  // Videos
  const existingVideos = await prisma.video.findMany({
    where: { parentId },
    select: { platform: true, externalId: true },
  });
  const existingKeys = new Set(
    existingVideos.map((v) => `${v.platform}:${v.externalId}`)
  );

  const toCreate = starter.videos
    .filter((v) => !existingKeys.has(`${v.platform}:${v.externalId}`))
    .map((v) => ({ parentId, ...v }));

  if (toCreate.length > 0) {
    await prisma.video.createMany({ data: toCreate });
  }

  // Blocklist rules
  const existingRules = await prisma.blocklistRule.count({
    where: { parentId },
  });
  if (existingRules === 0) {
    await prisma.blocklistRule.createMany({
      data: starter.blockRules.map((r) => ({ parentId, ...r })),
    });
  }
}

export async function runChildlySeed(prisma: PrismaClient, resetCatalog = false) {
  await prisma.parentSettings.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      pinCode: "1234",
      dailyClipLimit: 0,
      liveDiscoveryEnabled: true,
      testDayOverride: null,
    },
  });

  await seedScope(prisma, null, resetCatalog);
}
