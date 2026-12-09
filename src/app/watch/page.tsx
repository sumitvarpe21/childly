import type { Metadata } from "next";
import {
  getDeviceTestDayFromCookies,
  getLoggedInAccountFromCookies,
} from "@/lib/auth";
import { getDayOfWeekFromDate } from "@/lib/constants";
import { buildKidsFeedData } from "@/lib/feed-service";
import { KidsFeedView } from "@/components/KidsFeedView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kids Mode",
  description: "Distraction-free, parent-scheduled YouTube Shorts & Instagram Reels.",
};

export default async function WatchPage() {
  const [account, deviceTestDay] = await Promise.all([
    getLoggedInAccountFromCookies(),
    getDeviceTestDayFromCookies(),
  ]);

  const effectiveDay = deviceTestDay ?? getDayOfWeekFromDate();

  // Server-render initial curated Shorts immediately so first paint has zero loading spinner
  const initialFeed = await buildKidsFeedData({
    accountUserId: account?.userId ?? null,
    effectiveDay,
    isTestDayOverride: Boolean(deviceTestDay),
    includeLiveDiscovery: false,
  });

  return <KidsFeedView initialFeed={initialFeed} />;
}
