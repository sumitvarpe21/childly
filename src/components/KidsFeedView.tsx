"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  Shield,
  AlertCircle,
  RefreshCw,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Hand,
} from "lucide-react";
import { DAY_LABELS, getDayOfWeekFromDate } from "@/lib/constants";
import type { FeedVideoItem, KidsFeedPayload } from "@/lib/feed-service";
import { ChildlyLogo } from "./ChildlyLogo";
import { PinLockModal } from "./PinLockModal";

interface KidsFeedViewProps {
  initialFeed?: KidsFeedPayload;
}

const WATCHED_STORAGE_KEY = "childly_watched_ids_v1";

function readWatchedFromStorage(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(WATCHED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeWatchedToStorage(ids: string[]) {
  if (typeof window === "undefined") return;
  const trimmed = ids.slice(-600);
  try {
    window.localStorage.setItem(WATCHED_STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // Ignore quota errors
  }
  const cookieIds = trimmed.slice(-50).join(",");
  document.cookie = `childly_recent_seen=${encodeURIComponent(cookieIds)}; path=/; max-age=604800; SameSite=Lax`;
}

export function KidsFeedView({ initialFeed }: KidsFeedViewProps) {
  const router = useRouter();
  const [feed, setFeed] = useState<KidsFeedPayload | null>(initialFeed ?? null);
  const [videos, setVideos] = useState<FeedVideoItem[]>(
    initialFeed?.videos ?? []
  );
  const [loading, setLoading] = useState(
    !initialFeed || initialFeed.videos.length === 0
  );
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

  // Keyed iframe & YouTube onReady / playerState handshake tracking
  const iframeMapRef = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const mountAutoplayRef = useRef<Map<string, number>>(new Map());
  const readySetRef = useRef<Set<string>>(new Set());
  const playingSetRef = useRef<Set<string>>(new Set());
  const prewarmedSetRef = useRef<Set<string>>(new Set());
  const activeStartedIdRef = useRef<string | null>(null);
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({});
  const lastUnmuteRetryRef = useRef<Record<string, number>>({});
  const activeVideoIdRef = useRef<string | null>(null);
  const currentIndexRef = useRef<number>(currentIndex);
  currentIndexRef.current = currentIndex;
  const isMutedRef = useRef<boolean>(isMuted);
  isMutedRef.current = isMuted;
  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;

  const stageRef = useRef<HTMLDivElement | null>(null);
  const transitionLockRef = useRef(false);
  const pointerStartRef = useRef<{ id: number; y: number; time: number } | null>(
    null
  );
  const seenIdsRef = useRef<string[]>([]);
  const seenSetRef = useRef<Set<string>>(new Set());
  const videosRef = useRef<FeedVideoItem[]>(videos);
  videosRef.current = videos;

  const markSeen = useCallback((externalId: string) => {
    if (!externalId) return;
    if (!seenSetRef.current.has(externalId)) {
      seenSetRef.current.add(externalId);
      seenIdsRef.current = [...seenIdsRef.current, externalId].slice(-600);
      writeWatchedToStorage(seenIdsRef.current);
    }
  }, []);

  const loadFeed = useCallback(
    async (backgroundMerge = false, resetSeen = false) => {
      if (!backgroundMerge) setLoading(true);
      try {
        const clientDay = getDayOfWeekFromDate();
        const testDay =
          typeof window !== "undefined"
            ? window.localStorage.getItem("childly_test_day")
            : null;

        if (resetSeen) {
          seenIdsRef.current = [];
          seenSetRef.current.clear();
          writeWatchedToStorage([]);
        }

        const excludeSet = new Set<string>(seenSetRef.current);
        if (backgroundMerge) {
          for (const v of videosRef.current) excludeSet.add(v.externalId);
        }

        const qs = new URLSearchParams({ clientDay });
        if (testDay) qs.set("testDay", testDay);
        if (excludeSet.size > 0 && !resetSeen) {
          qs.set("exclude", Array.from(excludeSet).slice(-160).join(","));
        }

        const res = await fetch(`/api/feed?${qs.toString()}`, {
          cache: "no-store",
        });
        const data: KidsFeedPayload = await res.json();
        setFeed(data);

        const freshOnly = (data.videos ?? []).filter(
          (v) => !seenSetRef.current.has(v.externalId)
        );

        if (backgroundMerge && videosRef.current.length > 0) {
          if (freshOnly.length > 0) {
            setVideos((prev) => {
              const existing = new Set(prev.map((x) => x.externalId));
              const toAppend = freshOnly.filter(
                (v) => !existing.has(v.externalId)
              );
              return toAppend.length > 0 ? [...prev, ...toAppend] : prev;
            });
          }
        } else if (!resetSeen && freshOnly.length === 0 && excludeSet.size > 0) {
          await loadFeed(false, true);
          return;
        } else {
          mountAutoplayRef.current.clear();
          readySetRef.current.clear();
          playingSetRef.current.clear();
          prewarmedSetRef.current.clear();
          activeStartedIdRef.current = null;
          setPlayingIds({});
          setIsPaused(false);
          isPausedRef.current = false;
          setVideos(freshOnly.length > 0 ? freshOnly : data.videos ?? []);
          setCurrentIndex(0);
          setFallbackActive(false);
        }
      } catch {
        // Keep graceful UI
      } finally {
        if (!backgroundMerge) setLoading(false);
      }
    },
    []
  );

  const fetchMoreLiveClips = useCallback(async (): Promise<number> => {
    if (fetchingMore || !feed?.liveDiscoveryEnabled) return 0;
    setFetchingMore(true);
    try {
      const clientDay = getDayOfWeekFromDate();
      const testDay =
        typeof window !== "undefined"
          ? window.localStorage.getItem("childly_test_day")
          : null;

      const excludeSet = new Set<string>(seenSetRef.current);
      for (const v of videosRef.current) excludeSet.add(v.externalId);

      const qs = new URLSearchParams({
        clientDay,
        exclude: Array.from(excludeSet).slice(-160).join(","),
      });
      if (testDay) qs.set("testDay", testDay);

      const res = await fetch(`/api/feed?${qs.toString()}`, {
        cache: "no-store",
      });
      const data: KidsFeedPayload = await res.json();
      const candidates = data.videos ?? [];
      let addedCount = 0;

      if (candidates.length > 0) {
        setVideos((prev) => {
          const existing = new Set(prev.map((x) => x.externalId));
          const fresh = candidates.filter(
            (v) =>
              !existing.has(v.externalId) &&
              !seenSetRef.current.has(v.externalId)
          );
          addedCount = fresh.length;
          return fresh.length > 0 ? [...prev, ...fresh] : prev;
        });
      }
      return addedCount;
    } catch {
      return 0;
    } finally {
      setFetchingMore(false);
    }
  }, [fetchingMore, feed?.liveDiscoveryEnabled]);

  useEffect(() => {
    const stored = readWatchedFromStorage();
    seenIdsRef.current = stored;
    seenSetRef.current = new Set(stored);

    const testDay = window.localStorage.getItem("childly_test_day");
    const dayMismatch =
      Boolean(testDay) &&
      initialFeed?.effectiveDay &&
      testDay !== initialFeed.effectiveDay;

    const unwatchedSsr = (initialFeed?.videos ?? []).filter(
      (v) => !seenSetRef.current.has(v.externalId)
    );

    if (dayMismatch || unwatchedSsr.length === 0) {
      setVideos([]);
      loadFeed(false);
    } else {
      setVideos(unwatchedSsr);
      setLoading(false);
      loadFeed(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      videos.length > 0 &&
      videos.length - 1 - currentIndex < 6 &&
      feed?.liveDiscoveryEnabled
    ) {
      fetchMoreLiveClips();
    }
  }, [
    currentIndex,
    videos.length,
    feed?.liveDiscoveryEnabled,
    fetchMoreLiveClips,
  ]);

  const currentVideo = videos[currentIndex] ?? null;
  activeVideoIdRef.current = currentVideo?.id ?? null;

  useEffect(() => {
    if (!currentVideo || loading) return;
    const timer = setTimeout(() => {
      markSeen(currentVideo.externalId);
    }, 3000);
    return () => clearTimeout(timer);
  }, [currentVideo, loading, markSeen]);

  const sendCommandToVideo = useCallback(
    (videoId: string | undefined, func: string, args: unknown[] = []) => {
      if (!videoId) return;
      const win = iframeMapRef.current.get(videoId)?.contentWindow;
      if (!win) return;
      win.postMessage(JSON.stringify({ event: "command", func, args }), "*");
    },
    []
  );

  const sendYouTubeCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      sendCommandToVideo(activeVideoIdRef.current ?? undefined, func, args);
    },
    [sendCommandToVideo]
  );

  const registerYouTubeListeners = useCallback((videoId: string) => {
    let attempts = 0;
    const ping = () => {
      if (readySetRef.current.has(videoId)) return;
      const win = iframeMapRef.current.get(videoId)?.contentWindow;
      if (win) {
        win.postMessage(
          JSON.stringify({ event: "listening", id: videoId, channel: "widget" }),
          "*"
        );
      }
      attempts += 1;
      if (attempts < 10) {
        setTimeout(ping, 150);
      }
    };
    ping();
  }, []);

  const maybePrewarmNextSlide = useCallback(() => {
    const activeId = activeVideoIdRef.current;
    // Wait until current video is actively playing so active startup never fights for hardware decoders
    if (!activeId || !playingSetRef.current.has(activeId)) return;
    const nextVideo = videosRef.current[currentIndexRef.current + 1];
    if (
      !nextVideo ||
      nextVideo.platform !== "YOUTUBE" ||
      !readySetRef.current.has(nextVideo.id) ||
      prewarmedSetRef.current.has(nextVideo.id)
    ) {
      return;
    }
    prewarmedSetRef.current.add(nextVideo.id);
    sendCommandToVideo(nextVideo.id, "mute");
    sendCommandToVideo(nextVideo.id, "playVideo");
  }, [sendCommandToVideo]);

  // Listen to YouTube IFrame postMessage events so play/pause/unMute & pre-buffering stay exact
  useEffect(() => {
    function handleYouTubeMessage(e: MessageEvent) {
      if (typeof e.origin === "string" && !e.origin.includes("youtube")) return;
      if (typeof e.data !== "string" || !e.data.startsWith("{")) return;

      try {
        const msg = JSON.parse(e.data) as {
          event?: string;
          id?: string;
          info?: { muted?: boolean; playerState?: number };
        };

        let videoId = msg.id;
        if (!videoId) {
          for (const [id, frame] of iframeMapRef.current.entries()) {
            if (frame.contentWindow === e.source) {
              videoId = id;
              break;
            }
          }
        }
        if (!videoId) return;

        if (
          msg.event === "onReady" ||
          msg.event === "initialDelivery" ||
          msg.event === "infoDelivery"
        ) {
          const firstReady = !readySetRef.current.has(videoId);
          if (firstReady) {
            readySetRef.current.add(videoId);
          }

          if (videoId === activeVideoIdRef.current) {
            // Track actual PLAYING state (1) so thumbnail covers YouTube's red Play button until frames render
            if (msg.info?.playerState === 1) {
              if (!playingSetRef.current.has(videoId)) {
                playingSetRef.current.add(videoId);
                setPlayingIds((prev) =>
                  prev[videoId!] ? prev : { ...prev, [videoId!]: true }
                );
              }
              maybePrewarmNextSlide();
            }

            // Trigger initial play at most once per activation and NEVER override user pause
            if (
              !isPausedRef.current &&
              activeStartedIdRef.current !== videoId &&
              (firstReady || msg.event === "onReady")
            ) {
              activeStartedIdRef.current = videoId;
              sendCommandToVideo(videoId, "playVideo");
              sendCommandToVideo(
                videoId,
                isMutedRef.current ? "mute" : "unMute"
              );
            } else if (
              !isPausedRef.current &&
              msg.event === "infoDelivery" &&
              msg.info?.muted === true &&
              !isMutedRef.current
            ) {
              const now = Date.now();
              const last = lastUnmuteRetryRef.current[videoId] ?? 0;
              if (last === 0 || (now - last > 800 && now - last < 4000)) {
                lastUnmuteRetryRef.current[videoId] = now;
                sendCommandToVideo(videoId, "unMute");
              }
            }
          } else {
            // Inactive next slide: if it just buffered frame 0 (playerState === 1), pause immediately at 0s
            if (msg.info?.playerState === 1) {
              sendCommandToVideo(videoId, "pauseVideo");
              sendCommandToVideo(videoId, "seekTo", [0, true]);
            } else if (firstReady || msg.event === "onReady") {
              sendCommandToVideo(videoId, "mute");
              maybePrewarmNextSlide();
            }
          }
        }
      } catch {
        // Ignore unrelated postMessages
      }
    }

    window.addEventListener("message", handleYouTubeMessage);
    return () => window.removeEventListener("message", handleYouTubeMessage);
  }, [sendCommandToVideo, maybePrewarmNextSlide]);

  // Safety fallback: reveal iframe after 2.2s even if a device throttles playerState events
  useEffect(() => {
    if (!currentVideo || loading) return;
    const vid = currentVideo.id;
    if (playingIds[vid]) return;
    const t = setTimeout(() => {
      playingSetRef.current.add(vid);
      setPlayingIds((prev) => (prev[vid] ? prev : { ...prev, [vid]: true }));
      maybePrewarmNextSlide();
    }, 2200);
    return () => clearTimeout(t);
  }, [currentVideo, loading, playingIds, maybePrewarmNextSlide]);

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

    if (isPausedRef.current) {
      isPausedRef.current = false;
      setIsPaused(false);
      activeStartedIdRef.current = currentVideo.id;
      sendYouTubeCommand("playVideo");
      if (isMutedRef.current) {
        sendYouTubeCommand("unMute");
        setIsMuted(false);
        isMutedRef.current = false;
      }
      showTapIcon("play");
    } else if (isMutedRef.current) {
      isMutedRef.current = false;
      setIsMuted(false);
      activeStartedIdRef.current = currentVideo.id;
      sendYouTubeCommand("unMute");
      sendYouTubeCommand("playVideo");
      showTapIcon("play");
    } else {
      isPausedRef.current = true;
      setIsPaused(true);
      sendYouTubeCommand("pauseVideo");
      showTapIcon("pause");
    }
  }, [currentVideo, sendYouTubeCommand]);

  const handleToggleMute = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      if (currentVideo?.platform !== "YOUTUBE") return;
      if (isMutedRef.current) {
        isMutedRef.current = false;
        isPausedRef.current = false;
        setIsMuted(false);
        setIsPaused(false);
        activeStartedIdRef.current = currentVideo.id;
        sendYouTubeCommand("unMute");
        sendYouTubeCommand("playVideo");
      } else {
        isMutedRef.current = true;
        setIsMuted(true);
        sendYouTubeCommand("mute");
      }
    },
    [currentVideo?.id, currentVideo?.platform, sendYouTubeCommand]
  );

  const commitNext = useCallback(async () => {
    if (
      transitionLockRef.current ||
      !currentVideo ||
      videosRef.current.length === 0
    )
      return;
    transitionLockRef.current = true;
    setDragOffsetY(0);

    const outgoingId = currentVideo.id;
    sendCommandToVideo(outgoingId, "pauseVideo");
    sendCommandToVideo(outgoingId, "mute");

    markSeen(currentVideo.externalId);

    if (feed?.isParentLoggedIn) {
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
    }

    setFallbackActive(false);
    setIgInteractMode(false);
    isPausedRef.current = false;
    setIsPaused(false);

    let nextIdx = currentIndex + 1;
    if (nextIdx >= videosRef.current.length) {
      const added = await fetchMoreLiveClips();
      if (added > 0) {
        nextIdx = currentIndex + 1;
      } else {
        await loadFeed(false, true);
        transitionLockRef.current = false;
        return;
      }
    }

    const nextVideo = videosRef.current[nextIdx];
    activeVideoIdRef.current = nextVideo?.id ?? null;
    activeStartedIdRef.current = null;
    setCurrentIndex(nextIdx);

    if (nextVideo?.platform === "YOUTUBE" && readySetRef.current.has(nextVideo.id)) {
      // Preloaded iframe is already ready: trigger play & sound synchronously inside the swipe gesture
      lastUnmuteRetryRef.current[nextVideo.id] = 0;
      activeStartedIdRef.current = nextVideo.id;
      sendCommandToVideo(nextVideo.id, "playVideo");
      sendCommandToVideo(
        nextVideo.id,
        isMutedRef.current ? "mute" : "unMute"
      );
    }

    setTimeout(() => {
      transitionLockRef.current = false;
    }, 180);
  }, [
    currentVideo,
    currentIndex,
    feed?.isParentLoggedIn,
    markSeen,
    fetchMoreLiveClips,
    loadFeed,
    sendCommandToVideo,
  ]);

  const commitPrevious = useCallback(() => {
    if (
      transitionLockRef.current ||
      videosRef.current.length <= 1 ||
      currentIndex === 0
    ) {
      setDragOffsetY(0);
      return;
    }
    transitionLockRef.current = true;
    setDragOffsetY(0);

    const outgoingId = videosRef.current[currentIndex]?.id;
    sendCommandToVideo(outgoingId, "pauseVideo");
    sendCommandToVideo(outgoingId, "mute");

    setFallbackActive(false);
    setIgInteractMode(false);
    isPausedRef.current = false;
    setIsPaused(false);

    const prevIdx = Math.max(0, currentIndex - 1);
    const prevVideo = videosRef.current[prevIdx];
    activeVideoIdRef.current = prevVideo?.id ?? null;
    activeStartedIdRef.current = null;
    setCurrentIndex(prevIdx);

    if (prevVideo?.platform === "YOUTUBE") {
      lastUnmuteRetryRef.current[prevVideo.id] = 0;
      if (readySetRef.current.has(prevVideo.id)) {
        activeStartedIdRef.current = prevVideo.id;
        sendCommandToVideo(prevVideo.id, "playVideo");
        sendCommandToVideo(
          prevVideo.id,
          isMutedRef.current ? "mute" : "unMute"
        );
      }
    }

    setTimeout(() => {
      transitionLockRef.current = false;
    }, 180);
  }, [currentIndex, sendCommandToVideo]);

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

  function handleWheel(e: React.WheelEvent) {
    if (pinModalOpen || !currentVideo) return;
    if (Math.abs(e.deltaY) < 25) return;
    if (e.deltaY > 0) {
      commitNext();
    } else {
      commitPrevious();
    }
  }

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

  // Sliding window: lightweight thumbnail for [prev], live iframes ONLY for [current, next]
  // Keeps max concurrent mobile hardware video decoders at 2 instead of 4.
  const windowStart = Math.max(0, currentIndex - 1);
  const windowEnd = Math.min(videos.length - 1, currentIndex + 1);
  const mountedSlides =
    !loading && currentVideo
      ? videos
          .slice(windowStart, windowEnd + 1)
          .map((video, offset) => ({ video, idx: windowStart + offset }))
      : [];

  const getEmbedSrc = (video: FeedVideoItem, isCurrentlyActive: boolean) => {
    if (video.platform !== "YOUTUBE") return video.embedUrl;
    if (!mountAutoplayRef.current.has(video.id)) {
      mountAutoplayRef.current.set(video.id, isCurrentlyActive ? 1 : 0);
    }
    const autoFlag = mountAutoplayRef.current.get(video.id) ?? 0;
    return `https://www.youtube.com/embed/${video.externalId}?enablejsapi=1&autoplay=${autoFlag}&mute=1&playsinline=1&controls=0&fs=0&iv_load_policy=3&disablekb=1&loop=1&playlist=${video.externalId}&rel=0&modestbranding=1`;
  };

  return (
    <div
      onWheel={handleWheel}
      className="flex min-h-[100dvh] flex-col bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40 select-none"
    >
      {/* Distraction-free Kids Header (Sound toggle lives here, never overlapping video!) */}
      <header className="sticky top-0 z-30 border-b border-amber-200/70 bg-[#FFFBF2]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <ChildlyLogo size="sm" showText={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Link
                  href="/"
                  className="text-base font-extrabold tracking-tight text-stone-900 hover:text-amber-700"
                >
                  childly
                </Link>
                {feed?.isTestDayOverride && (
                  <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                    Simulated
                  </span>
                )}
              </div>
              <p className="truncate text-[11px] font-medium text-stone-600">
                {dayLabel} • {themeBanner}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {currentVideo?.platform === "YOUTUBE" && !fallbackActive && (
              <button
                type="button"
                onClick={handleToggleMute}
                title={isMuted ? "Tap for sound" : "Mute sound"}
                aria-label={isMuted ? "Unmute sound" : "Mute sound"}
                className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold shadow-sm transition ${
                  isMuted
                    ? "border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                }`}
              >
                {isMuted ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Sound</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">On</span>
                  </>
                )}
              </button>
            )}

            {igInteractMode && (
              <button
                type="button"
                onClick={() => setIgInteractMode(false)}
                className="flex h-8 items-center gap-1 rounded-full bg-amber-500 px-2.5 text-[11px] font-bold text-white shadow-sm"
              >
                <Hand className="h-3.5 w-3.5" />
                Swipe
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (currentVideo) markSeen(currentVideo.externalId);
                loadFeed(false);
              }}
              disabled={loading}
              title="Load fresh Shorts & Reels"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-500 shadow-sm transition hover:bg-amber-50 disabled:opacity-50"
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
              title="Parent Settings"
              aria-label="Parent Settings"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-500 shadow-sm transition hover:border-amber-300 hover:bg-amber-50"
            >
              <Lock className="h-3.5 w-3.5 text-amber-600" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Unlimited Swipeable Shorts & Reels Stage */}
      <main className="flex flex-1 flex-col items-center justify-center overflow-hidden px-3 py-2">
        {loading && (
          <div className="flex aspect-[9/16] h-[calc(100dvh-154px)] max-h-[700px] w-auto max-w-full flex-col items-center justify-center rounded-[28px] border border-amber-200 bg-white p-6 text-center shadow-md">
            <RefreshCw className="mb-3 h-8 w-8 animate-spin text-amber-500" />
            <p className="text-sm font-semibold text-stone-600">
              Loading fresh Shorts...
            </p>
          </div>
        )}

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
              Open Parent Hub
            </button>
          </div>
        )}

        {/* Full-Screen 9:16 Preloaded Sliding Stack + Clean Footer Bar BELOW Frame */}
        {!loading && currentVideo && (
          <div className="flex w-full max-w-[405px] flex-col items-center">
            <div
              ref={stageRef}
              className="relative aspect-[9/16] h-[calc(100dvh-154px)] max-h-[700px] w-auto max-w-full overflow-hidden rounded-[26px] border-2 border-amber-200 bg-stone-950 shadow-2xl"
            >
              {mountedSlides.map(({ video, idx }) => {
                const isActive = idx === currentIndex;
                const isPrevPreviewOnly = idx < currentIndex;
                const isSlidePlaying = Boolean(playingIds[video.id]);
                const relativeSlots = idx - currentIndex;
                const slideTransform = `translate3d(0, calc(${relativeSlots * 100}% + ${dragOffsetY}px), 0)`;
                const slideTransition = isDragging
                  ? "none"
                  : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)";
                const slideSrc = isPrevPreviewOnly
                  ? ""
                  : getEmbedSrc(video, isActive);

                return (
                  <div
                    key={video.id}
                    style={{
                      transform: slideTransform,
                      transition: slideTransition,
                      willChange: "transform",
                    }}
                    className="absolute inset-0 h-full w-full bg-stone-950"
                  >
                    {!(isActive && fallbackActive) ? (
                      <>
                        {video.platform === "YOUTUBE" && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={`https://i.ytimg.com/vi/${video.externalId}/hqdefault.jpg`}
                            alt=""
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-0 z-[15] h-full w-full object-cover transition-opacity duration-200 ${
                              !isPrevPreviewOnly && isSlidePlaying
                                ? "opacity-0"
                                : "opacity-100"
                            }`}
                          />
                        )}
                        {!isPrevPreviewOnly && (
                          <iframe
                            ref={(el) => {
                              if (el) {
                                iframeMapRef.current.set(video.id, el);
                              } else {
                                iframeMapRef.current.delete(video.id);
                                readySetRef.current.delete(video.id);
                                playingSetRef.current.delete(video.id);
                                prewarmedSetRef.current.delete(video.id);
                              }
                            }}
                            src={slideSrc}
                            title={video.title}
                            onLoad={() => {
                              if (video.platform !== "YOUTUBE") return;
                              registerYouTubeListeners(video.id);
                            }}
                            className="relative z-10 h-full w-full border-0"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            allowFullScreen
                            onError={() => {
                              if (isActive) setFallbackActive(true);
                            }}
                          />
                        )}
                        {isActive &&
                          isPaused &&
                          video.platform === "YOUTUBE" && (
                            <div className="pointer-events-none absolute inset-0 z-[18] flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
                              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/65 text-white shadow-lg">
                                <Play className="ml-0.5 h-7 w-7 fill-white" />
                              </div>
                            </div>
                          )}
                      </>
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center bg-gradient-to-b from-stone-900 to-stone-800 p-6 text-center text-white">
                        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
                          <AlertCircle className="h-8 w-8" />
                        </div>
                        <h3 className="text-lg font-bold leading-snug">
                          {video.title}
                        </h3>
                        <p className="mt-1 text-xs text-stone-300">
                          by {video.creatorName}
                        </p>
                        <p className="mt-4 max-w-xs text-xs leading-relaxed text-stone-400">
                          This creator disabled embedded playback. Swipe to
                          continue.
                        </p>
                      </div>
                    )}

                    {/* Unobstructed Full-Screen Swipe & Tap Gesture Layer */}
                    {isActive && !igInteractMode && (
                      <div
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerCancel={handlePointerCancel}
                        className="touch-none absolute inset-0 z-20 cursor-grab active:cursor-grabbing"
                      />
                    )}

                    {/* Center Tap Play/Pause Feedback */}
                    {isActive && tapFeedback && (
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
                  </div>
                );
              })}
            </div>

            {/* Clean Info Bar BELOW the Video Frame — Zero Overlap with Subtitles or YouTube Watermark */}
            <div className="mt-2 flex w-full min-w-0 items-center justify-between gap-2.5 rounded-2xl border border-amber-200/70 bg-white/95 px-3 py-2 shadow-sm">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xs font-bold leading-snug text-stone-900">
                  {currentVideo.title}
                </p>
                <p className="mt-0.5 truncate text-[11px] text-stone-500">
                  {currentVideo.creatorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setFallbackActive((prev) => !prev)}
                className="shrink-0 rounded-xl bg-stone-100 px-2.5 py-1.5 text-[11px] font-semibold text-stone-600 hover:bg-amber-100 hover:text-amber-900"
              >
                {fallbackActive ? "Retry embed" : "Not loading?"}
              </button>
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
