import type { Metadata } from "next";
import {
  getDeviceTestDayFromCookies,
  getLoggedInAccountFromCookies,
  getRecentSeenFromCookies,
} from "@/lib/auth";
import { getDayOfWeekFromDate } from "@/lib/constants";
import { buildKidsFeedData } from "@/lib/feed-service";
import { KidsFeedView } from "@/components/KidsFeedView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kids Mode — Filtered Shorts & Reels",
  description: "Distraction-free, parent-scheduled YouTube Shorts & Instagram Reels on childly.",
  alternates: {
    canonical: "/watch",
  },
};

export default async function WatchPage() {
  const [account, deviceTestDay, recentSeenIds] = await Promise.all([
    getLoggedInAccountFromCookies(),
    getDeviceTestDayFromCookies(),
    getRecentSeenFromCookies(),
  ]);

  const effectiveDay = deviceTestDay ?? getDayOfWeekFromDate();

  // Server-render unseen curated Shorts immediately; client hydrates live Shorts right away if all curated are already seen
  const initialFeed = await buildKidsFeedData({
    accountUserId: account?.userId ?? null,
    effectiveDay,
    isTestDayOverride: Boolean(deviceTestDay),
    includeLiveDiscovery: false,
    excludeIds: recentSeenIds,
  });

  return <KidsFeedView initialFeed={initialFeed} />;
}
