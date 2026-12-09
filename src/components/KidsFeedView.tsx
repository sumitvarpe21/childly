"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Lock,
  Shield,
  AlertCircle,
  Youtube,
  Instagram,
  RefreshCw,
  ChevronsDown,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Hand,
} from "lucide-react";
import { DAY_LABELS, DayOfWeek, getDayOfWeekFromDate } from "@/lib/constants";
import { PinLockModal } from "./PinLockModal";

interface KidsVideo {
  id: string;
  platform: "YOUTUBE" | "INSTAGRAM";
  externalId: string;
  sourceUrl: string;
  embedUrl: string;
  title: string;
  creatorName: string;
  theme: string;
  language: string;
  ageGroup: string;
  durationSeconds: number;
  isLiveDiscovered?: boolean;
}

interface FeedResponse {
  effectiveDay: DayOfWeek;
  isTestDayOverride: boolean;
  isParentLoggedIn?: boolean;
  liveDiscoveryEnabled: boolean;
  watchDate: string;
  schedule: {
    dayOfWeek: DayOfWeek;
    themes: string[];
    allowedLanguages: string[];
    allowedPlatforms: string[];
    description: string;
  } | null;
  clipsWatchedToday: number;
  totalCatalogCount: number;
  filteredOutCount: number;
  videos: KidsVideo[];
}

export function KidsFeedView() {
  const router = useRouter();
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [videos, setVideos] = useState<KidsVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fallbackActive, setFallbackActive] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);

  // Playback & gesture states
  const [isMuted, setIsMuted] = useState(true);
  const [isPaused, setIsPaused] = useState(false);
  const [tapFeedback, setTapFeedback] = useState<"play" | "pause" | null>(null);
  const [igInteractMode, setIgInteractMode] = useState(false);

  // Live follow-your-finger vertical drag state
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [animatingPhase, setAnimatingPhase] = useState<
    "idle" | "exit-up" | "exit-down" | "enter-from-bottom" | "enter-from-top"
  >("idle");

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const transitionLockRef = useRef(false);
  const pointerStartRef = useRef<{ id: number; y: number; time: number } | null>(
    null
  );

  const loadFeed = useCallback(async () => {
    setLoading(true);
    try {
      const clientDay = getDayOfWeekFromDate();
      const testDay =
        typeof window !== "undefined"
          ? window.localStorage.getItem("childly_test_day")
          : null;
      const qs = new URLSearchParams({ clientDay });
      if (testDay) qs.set("testDay", testDay);

      const res = await fetch(`/api/feed?${qs.toString()}`, {
        cache: "no-store",
      });
      const data: FeedResponse = await res.json();
      setFeed(data);
      setVideos(data.videos ?? []);
      setCurrentIndex(0);
      setFallbackActive(false);
    } catch {
      // Keep graceful UI
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchMoreLiveClips = useCallback(async () => {
    if (fetchingMore || !feed?.liveDiscoveryEnabled) return;
    setFetchingMore(true);
    try {
      const clientDay = getDayOfWeekFromDate();
      const testDay =
        typeof window !== "undefined"
          ? window.localStorage.getItem("childly_test_day")
          : null;
      const exclude = videos.map((v) => v.externalId).join(",");
      const qs = new URLSearchParams({ clientDay, exclude });
      if (testDay) qs.set("testDay", testDay);

      const res = await fetch(`/api/feed?${qs.toString()}`, {
        cache: "no-store",
      });
      const data: FeedResponse = await res.json();
      if (Array.isArray(data.videos) && data.videos.length > 0) {
        setVideos((prev) => {
          const seen = new Set(prev.map((x) => x.externalId));
          const fresh = data.videos.filter((v) => !seen.has(v.externalId));
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
      }
    } catch {
      // Ignore transient network hiccups
    } finally {
      setFetchingMore(false);
    }
  }, [fetchingMore, feed?.liveDiscoveryEnabled, videos]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Pre-fetch next real-time filtered batch when child nears the end of current batch
  useEffect(() => {
    if (
      videos.length > 0 &&
      currentIndex >= videos.length - 3 &&
      feed?.liveDiscoveryEnabled
    ) {
      fetchMoreLiveClips();
    }
  }, [currentIndex, videos.length, feed?.liveDiscoveryEnabled, fetchMoreLiveClips]);

  const currentVideo = videos[currentIndex] ?? null;

  const sendYouTubeCommand = useCallback((func: string) => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: "command", func, args: [] }),
      "*"
    );
  }, []);

  const showTapIcon = (kind: "play" | "pause") => {
    setTapFeedback(kind);
    setTimeout(() => setTapFeedback(null), 550);
  };

  const handleTogglePlayOrInteract = useCallback(() => {
    if (!currentVideo) return;

    if (currentVideo.platform === "INSTAGRAM") {
      setIgInteractMode(true);
      return;
    }

    if (isPaused) {
      sendYouTubeCommand("playVideo");
      if (isMuted) {
        sendYouTubeCommand("unMute");
        setIsMuted(false);
      }
      setIsPaused(false);
      showTapIcon("play");
    } else if (isMuted) {
      sendYouTubeCommand("unMute");
      sendYouTubeCommand("playVideo");
      setIsMuted(false);
      showTapIcon("play");
    } else {
      sendYouTubeCommand("pauseVideo");
      setIsPaused(true);
      showTapIcon("pause");
    }
  }, [currentVideo, isPaused, isMuted, sendYouTubeCommand]);

  const handleToggleMute = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      if (currentVideo?.platform !== "YOUTUBE") return;
      if (isMuted) {
        sendYouTubeCommand("unMute");
        sendYouTubeCommand("playVideo");
        setIsMuted(false);
        setIsPaused(false);
      } else {
        sendYouTubeCommand("mute");
        setIsMuted(true);
      }
    },
    [currentVideo?.platform, isMuted, sendYouTubeCommand]
  );

  const commitNext = useCallback(async () => {
    if (transitionLockRef.current || !currentVideo || videos.length === 0)
      return;
    transitionLockRef.current = true;
    setAnimatingPhase("exit-up");
    setDragOffsetY(0);

    await new Promise((r) => setTimeout(r, 220));

    // Passively log what was watched (never locks playback!)
    fetch("/api/watch-logs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        videoId: currentVideo.id,
        externalId: currentVideo.externalId,
        platform: currentVideo.platform,
        title: currentVideo.title,
        creatorName: currentVideo.creatorName,
        sourceUrl: currentVideo.sourceUrl,
        theme: currentVideo.theme,
      }),
    }).catch(() => {});

    setFallbackActive(false);
    setIgInteractMode(false);
    setIsPaused(false);
    setCurrentIndex((prev) => (prev + 1) % videos.length);
    setAnimatingPhase("enter-from-bottom");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimatingPhase("idle");
      });
    });

    setTimeout(() => {
      transitionLockRef.current = false;
    }, 320);
  }, [currentVideo, videos.length]);

  const commitPrevious = useCallback(async () => {
    if (transitionLockRef.current || videos.length <= 1 || currentIndex === 0) {
      setDragOffsetY(0);
      return;
    }
    transitionLockRef.current = true;
    setAnimatingPhase("exit-down");
    setDragOffsetY(0);

    await new Promise((r) => setTimeout(r, 220));

    setFallbackActive(false);
    setIgInteractMode(false);
    setIsPaused(false);
    setCurrentIndex((prev) => (prev - 1 + videos.length) % videos.length);
    setAnimatingPhase("enter-from-top");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setAnimatingPhase("idle");
      });
    });

    setTimeout(() => {
      transitionLockRef.current = false;
    }, 320);
  }, [videos.length, currentIndex]);

  // Keyboard navigation
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (pinModalOpen || !currentVideo) return;
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        commitNext();
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        commitPrevious();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pinModalOpen, currentVideo, commitNext, commitPrevious]);

  // Trackpad / mouse wheel scrolling anywhere
  function handleWheel(e: React.WheelEvent) {
    if (pinModalOpen || !currentVideo) return;
    if (Math.abs(e.deltaY) < 25) return;
    if (e.deltaY > 0) {
      commitNext();
    } else {
      commitPrevious();
    }
  }

  // Unified Pointer Events across the ENTIRE 9:16 card (Touch + Mouse Drag)
  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (transitionLockRef.current || !currentVideo) return;
    if ((e.target as HTMLElement).closest("button")) return;

    e.currentTarget.setPointerCapture(e.pointerId);
    pointerStartRef.current = {
      id: e.pointerId,
      y: e.clientY,
      time: Date.now(),
    };
    setIsDragging(true);
    setDragOffsetY(0);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointerStartRef.current || pointerStartRef.current.id !== e.pointerId)
      return;
    const rawDelta = e.clientY - pointerStartRef.current.y;
    const damped =
      currentIndex === 0 && rawDelta > 0 ? rawDelta * 0.3 : rawDelta;
    setDragOffsetY(damped);
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!pointerStartRef.current || pointerStartRef.current.id !== e.pointerId)
      return;

    const deltaY = e.clientY - pointerStartRef.current.y;
    const elapsed = Math.max(1, Date.now() - pointerStartRef.current.time);
    const velocity = Math.abs(deltaY) / elapsed;

    pointerStartRef.current = null;
    setIsDragging(false);

    if (Math.abs(deltaY) < 10) {
      setDragOffsetY(0);
      handleTogglePlayOrInteract();
      return;
    }

    const cardHeight = stageRef.current?.clientHeight ?? 600;
    const threshold = Math.min(80, cardHeight * 0.14);
    const isSwipeUp = deltaY < -threshold || (deltaY < -30 && velocity > 0.45);
    const isSwipeDown = deltaY > threshold || (deltaY > 30 && velocity > 0.45);

    if (isSwipeUp) {
      commitNext();
    } else if (isSwipeDown && currentIndex > 0) {
      commitPrevious();
    } else {
      setDragOffsetY(0);
    }
  }

  function handlePointerCancel() {
    pointerStartRef.current = null;
    setIsDragging(false);
    setDragOffsetY(0);
  }

  const dayLabel = feed?.effectiveDay
    ? DAY_LABELS[feed.effectiveDay] ?? feed.effectiveDay
    : "Today";
  const themeBanner =
    feed?.schedule?.themes?.join(" • ") || "Character Building";

  const embedSrc = currentVideo
    ? currentVideo.platform === "YOUTUBE"
      ? `https://www.youtube.com/embed/${currentVideo.externalId}?enablejsapi=1&autoplay=1&mute=1&playsinline=1&controls=0&loop=1&playlist=${currentVideo.externalId}&rel=0&modestbranding=1`
      : currentVideo.embedUrl
    : "";

  let cardTransform = `translateY(${dragOffsetY}px)`;
  let cardTransition = isDragging
    ? "none"
    : "transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease";
  let cardOpacity = 1;

  if (animatingPhase === "exit-up") {
    cardTransform = "translateY(-105%)";
    cardOpacity = 0.35;
  } else if (animatingPhase === "exit-down") {
    cardTransform = "translateY(105%)";
    cardOpacity = 0.35;
  } else if (animatingPhase === "enter-from-bottom") {
    cardTransform = "translateY(85%)";
    cardTransition = "none";
    cardOpacity = 0.6;
  } else if (animatingPhase === "enter-from-top") {
    cardTransform = "translateY(-85%)";
    cardTransition = "none";
    cardOpacity = 0.6;
  }

  return (
    <div
      onWheel={handleWheel}
      className="flex min-h-[100dvh] flex-col bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40 select-none"
    >
      {/* Top Safe Header — NO Search Bar, NO Clip Count Cap */}
      <header className="sticky top-0 z-30 border-b border-amber-200/70 bg-[#FFFBF2]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-stone-900">
                  childly
                </span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  Filtered Feed
                </span>
                {feed?.isTestDayOverride && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                    Simulated
                  </span>
                )}
              </div>
              <p className="text-[11px] font-medium text-stone-600">
                {dayLabel} • {themeBanner}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadFeed}
              disabled={loading}
              title="Refresh filtered Shorts & Reels"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 shadow-sm transition hover:bg-amber-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                if (feed?.isParentLoggedIn) {
                  setPinModalOpen(true);
                } else {
                  router.push("/parent");
                }
              }}
              className="flex items-center gap-1 rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50"
            >
              <Lock className="h-3.5 w-3.5 text-amber-600" />
              {feed?.isParentLoggedIn ? "Parent" : "Parent Login"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Unlimited Swipeable Shorts & Reels Stage */}
      <main className="flex flex-1 flex-col items-center justify-center overflow-hidden px-3 py-3">
        {/* Loading State */}
        {loading && (
          <div className="flex aspect-[9/16] h-[calc(100dvh-100px)] max-h-[760px] flex-col items-center justify-center rounded-[28px] border border-amber-200 bg-white p-6 text-center shadow-md">
            <RefreshCw className="mb-3 h-8 w-8 animate-spin text-amber-500" />
            <p className="text-sm font-semibold text-stone-600">
              Filtering today&apos;s Shorts &amp; Reels...
            </p>
          </div>
        )}

        {/* Empty Feed State */}
        {!loading && videos.length === 0 && (
          <div className="mx-auto max-w-md rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-md">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <Shield className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-bold text-stone-900">
              No Shorts or Reels Match Today&apos;s Filter
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              No Shorts or Reels currently match{" "}
              <strong>{dayLabel}&apos;s</strong> scheduled themes and language
              filters.
            </p>
            <button
              type="button"
              onClick={() => {
                if (feed?.isParentLoggedIn) {
                  setPinModalOpen(true);
                } else {
                  router.push("/parent");
                }
              }}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-white hover:bg-amber-600"
            >
              <Lock className="h-3.5 w-3.5" />
              {feed?.isParentLoggedIn ? "Open Parent Mode" : "Parent Login"}
            </button>
          </div>
        )}

        {/* Active Full-Screen 9:16 YT Shorts / Reels Swipe Viewport */}
        {!loading && currentVideo && (
          <div
            ref={stageRef}
            className="relative aspect-[9/16] h-[calc(100dvh-96px)] max-h-[780px] w-auto max-w-[calc(100vw-24px)] overflow-hidden rounded-[28px] border-2 border-amber-200 bg-stone-950 shadow-2xl"
          >
            <div
              key={currentVideo.id}
              style={{
                transform: cardTransform,
                transition: cardTransition,
                opacity: cardOpacity,
              }}
              className="relative h-full w-full"
            >
              {!fallbackActive ? (
                <iframe
                  ref={iframeRef}
                  key={currentVideo.id}
                  src={embedSrc}
                  title={currentVideo.title}
                  onLoad={() => {
                    if (currentVideo.platform === "YOUTUBE" && !isMuted) {
                      setTimeout(() => {
                        sendYouTubeCommand("unMute");
                        sendYouTubeCommand("playVideo");
                      }, 350);
                    }
                  }}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  onError={() => setFallbackActive(true)}
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center bg-gradient-to-b from-stone-900 to-stone-800 p-6 text-center text-white">
                  <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                    <AlertCircle className="h-8 w-8" />
                  </div>
                  <span className="mb-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
                    {currentVideo.platform} Embed Restricted
                  </span>
                  <h3 className="text-lg font-bold leading-snug">
                    {currentVideo.title}
                  </h3>
                  <p className="mt-1 text-xs text-stone-300">
                    by {currentVideo.creatorName} • {currentVideo.language}
                  </p>
                  <p className="mt-4 max-w-xs text-xs leading-relaxed text-stone-400">
                    This creator disabled embedded playback. Swipe up anywhere
                    on the screen to watch the next filtered Short or Reel.
                  </p>
                </div>
              )}

              {/* FULL-SCREEN SWIPE & TAP GESTURE LAYER */}
              {!igInteractMode && (
                <div
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerCancel}
                  className="touch-none absolute inset-0 z-20 cursor-grab active:cursor-grabbing"
                />
              )}

              {/* Center Tap Play/Pause Pop Feedback */}
              {tapFeedback && (
                <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                    {tapFeedback === "play" ? (
                      <Play className="h-7 w-7 fill-white" />
                    ) : (
                      <Pause className="h-7 w-7 fill-white" />
                    )}
                  </div>
                </div>
              )}

              {/* Top-Right Controls */}
              <div className="pointer-events-auto absolute right-3 top-3 z-30 flex items-center gap-2">
                {currentVideo.platform === "YOUTUBE" && !fallbackActive && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur-sm transition hover:bg-black/75"
                  >
                    {isMuted ? (
                      <>
                        <VolumeX className="h-3.5 w-3.5 text-amber-300" />
                        Tap for sound
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5 text-emerald-300" />
                        Sound on
                      </>
                    )}
                  </button>
                )}

                {igInteractMode && (
                  <button
                    type="button"
                    onClick={() => setIgInteractMode(false)}
                    className="flex items-center gap-1 rounded-full bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white shadow"
                  >
                    <Hand className="h-3.5 w-3.5" />
                    Enable Swipe
                  </button>
                )}
              </div>

              {/* Bottom Caption Overlay */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-4 pb-3.5 pt-12 text-white">
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold backdrop-blur-sm">
                    {currentVideo.platform === "YOUTUBE" ? (
                      <Youtube className="h-3 w-3 text-red-400" />
                    ) : (
                      <Instagram className="h-3 w-3 text-pink-400" />
                    )}
                    {currentVideo.platform === "YOUTUBE" ? "Short" : "Reel"}
                  </span>
                  <span className="rounded-full bg-amber-400/25 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                    {currentVideo.language}
                  </span>
                  <span className="rounded-full bg-emerald-400/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                    {currentVideo.isLiveDiscovered
                      ? "Live Filtered"
                      : "Parent Approved"}
                  </span>
                </div>

                <h2 className="line-clamp-2 text-sm font-bold leading-snug">
                  {currentVideo.title}
                </h2>
                <p className="mt-0.5 text-[11px] text-stone-300">
                  {currentVideo.creatorName} • {currentVideo.theme}
                </p>

                <div className="mt-2.5 flex items-center justify-between border-t border-white/15 pt-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                    <ChevronsDown className="h-3.5 w-3.5 animate-bounce" />
                    Swipe up anywhere for next
                    {fetchingMore ? " (loading more...)" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setFallbackActive((prev) => !prev)}
                    className="pointer-events-auto text-[10px] font-medium text-white/75 underline-offset-2 hover:text-white hover:underline"
                  >
                    {fallbackActive ? "Retry embed" : "Not loading?"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      <PinLockModal
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        onSuccess={() => {
          setPinModalOpen(false);
          router.push("/parent");
        }}
      />
    </div>
  );
}
