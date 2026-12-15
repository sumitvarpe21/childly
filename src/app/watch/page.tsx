import type { Metadata } from "next";
import {
  getDemoPrefsFromCookies,
  getDeviceTestDayFromCookies,
  getLoggedInAccountFromCookies,
  getRecentSeenFromCookies,
} from "@/lib/auth";
import { getDayOfWeekFromDate } from "@/lib/constants";
import { buildKidsFeedData } from "@/lib/feed-service";
import { KidsFeedView } from "@/components/KidsFeedView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kids Mode — Filtered YouTube Shorts",
  description:
    "Distraction-free, parent-scheduled YouTube Shorts on childly.",
  alternates: {
    canonical: "/watch",
  },
};

export default async function WatchPage() {
  const [account, deviceTestDay, recentSeenIds, demoPrefs] = await Promise.all([
    getLoggedInAccountFromCookies(),
    getDeviceTestDayFromCookies(),
    getRecentSeenFromCookies(),
    getDemoPrefsFromCookies(),
  ]);

  const effectiveDay = deviceTestDay ?? getDayOfWeekFromDate();

  // Server-render unseen curated Shorts immediately; client hydrates live Shorts right away if all curated are already seen
  const initialFeed = await buildKidsFeedData({
    accountUserId: account?.userId ?? null,
    effectiveDay,
    isTestDayOverride: Boolean(deviceTestDay),
    includeLiveDiscovery: false,
    excludeIds: recentSeenIds,
    demoPrefs: account ? null : demoPrefs,
  });

  return <KidsFeedView initialFeed={initialFeed} />;
}
