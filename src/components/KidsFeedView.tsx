"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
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
  Clock,
} from "lucide-react";
import { DAY_LABELS, getDayOfWeekFromDate } from "@/lib/constants";
import type { FeedVideoItem, KidsFeedPayload } from "@/lib/feed-service";
import {
  computeScreenTimeStatus,
  formatRemainingShort,
} from "@/lib/screen-time";
import { ChildlyLogo } from "./ChildlyLogo";
import { PinLockModal } from "./PinLockModal";

interface KidsFeedViewProps {
  initialFeed?: KidsFeedPayload;
}

const WATCHED_STORAGE_KEY = "childly_watched_ids_v1";
const VIEWER_SESSION_STORAGE_KEY = "childly_viewer_id_v1";

function getOrCreateViewerSessionKey(): string {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.localStorage.getItem(VIEWER_SESSION_STORAGE_KEY);
    if (existing && existing.length >= 8) return existing;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(VIEWER_SESSION_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `v-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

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
  const [inAppBrowser, setInAppBrowser] = useState(false);
  const [showBrowserAudioHint, setShowBrowserAudioHint] = useState(false);
  const [secondsWatchedToday, setSecondsWatchedToday] = useState<number>(
    initialFeed?.dailySecondsWatched ?? 0
  );
  const pendingSecondsRef = useRef<number>(0);

  // Live follow-your-finger vertical drag state
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Single persistent unlocked YouTube iframe refs & state (eliminates mobile decoder limits & audio loss)
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const [bootExternalId, setBootExternalId] = useState<string | null>(null);
  const [clientOrigin, setClientOrigin] = useState<string>("");
  const playerReadyRef = useRef(false);
  const loadedExternalIdRef = useRef<string | null>(null);
  const pendingExternalIdRef = useRef<string | null>(null);
  const actualPlayerStateRef = useRef<number>(-1);
  const [isActiveVideoPlaying, setIsActiveVideoPlaying] = useState(false);
  const lastUnmuteRetryRef = useRef<number>(0);
  const unmuteAttemptAtRef = useRef<number>(0);
  const isInAppWebViewRef = useRef<boolean>(false);
  const webViewAudioUnlockedRef = useRef<boolean>(false);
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
        if (data.isParentLoggedIn) {
          if (typeof data.dailySecondsWatched === "number") {
            setSecondsWatchedToday((prev) =>
              data.limitReached
                ? Math.max(prev, data.dailySecondsWatched)
                : data.dailySecondsWatched
            );
          }
        } else {
          const dateKey = data.watchDate || new Date().toISOString().slice(0, 10);
          let storedSec = 0;
          try {
            const raw = window.localStorage.getItem(`childly_demo_watch_${dateKey}`);
            storedSec = raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
          } catch {
            storedSec = 0;
          }
          setSecondsWatchedToday((prev) =>
            Math.max(prev, storedSec, data.dailySecondsWatched ?? 0)
          );
        }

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
          const nextList = freshOnly.length > 0 ? freshOnly : data.videos ?? [];
          actualPlayerStateRef.current = -1;
          setIsActiveVideoPlaying(false);
          setIsPaused(false);
          isPausedRef.current = false;
          setVideos(nextList);
          setCurrentIndex(0);
          setFallbackActive(false);
          const first = nextList[0];
          if (first?.platform === "YOUTUBE" && playerReadyRef.current) {
            if (loadedExternalIdRef.current !== first.externalId) {
              loadedExternalIdRef.current = first.externalId;
              ytIframeRef.current?.contentWindow?.postMessage(
                JSON.stringify({
                  event: "command",
                  func: "loadVideoById",
                  args: [first.externalId],
                }),
                "*"
              );
              ytIframeRef.current?.contentWindow?.postMessage(
                JSON.stringify({
                  event: "command",
                  func: isMutedRef.current ? "mute" : "unMute",
                  args: [],
                }),
                "*"
              );
            }
          } else if (first?.platform === "YOUTUBE") {
            pendingExternalIdRef.current = first.externalId;
          }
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
      const existing = new Set(videosRef.current.map((x) => x.externalId));
      const fresh = candidates.filter(
        (v) =>
          !existing.has(v.externalId) &&
          !seenSetRef.current.has(v.externalId)
      );
      const addedCount = fresh.length;

      if (addedCount > 0) {
        setVideos((prev) => {
          const prevSet = new Set(prev.map((x) => x.externalId));
          const uniqueFresh = fresh.filter((v) => !prevSet.has(v.externalId));
          return uniqueFresh.length > 0 ? [...prev, ...uniqueFresh] : prev;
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

  const dailyMinutesLimit = feed?.dailyMinutesLimit ?? 0;
  const screenTime = computeScreenTimeStatus(
    dailyMinutesLimit,
    secondsWatchedToday
  );
  const timeLimitReached = Boolean(feed?.limitReached || screenTime.limitReached);

  const flushPendingWatchSeconds = useCallback(() => {
    if (!feed?.isParentLoggedIn || pendingSecondsRef.current <= 0) return;
    const delta = pendingSecondsRef.current;
    pendingSecondsRef.current = 0;
    fetch("/api/watch-logs", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ addSeconds: delta }),
      keepalive: true,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.dailySecondsWatched === "number") {
          setSecondsWatchedToday((prev) => Math.max(prev, d.dailySecondsWatched));
        }
      })
      .catch(() => {});
  }, [feed?.isParentLoggedIn]);

  // Hydrate demo screen-time watch total from localStorage on initial load
  useEffect(() => {
    if (feed?.isParentLoggedIn) return;
    const dateKey = feed?.watchDate || new Date().toISOString().slice(0, 10);
    try {
      const raw = window.localStorage.getItem(`childly_demo_watch_${dateKey}`);
      const storedSec = raw ? Math.max(0, Number.parseInt(raw, 10) || 0) : 0;
      if (storedSec > 0) {
        setSecondsWatchedToday((prev) => Math.max(prev, storedSec));
      }
    } catch {
      // ignore
    }
  }, [feed?.isParentLoggedIn, feed?.watchDate]);

  // Active daily screen-time ticker (only runs when parent configured dailyMinutesLimit > 0)
  useEffect(() => {
    if (
      dailyMinutesLimit <= 0 ||
      timeLimitReached ||
      loading ||
      videos.length === 0
    ) {
      return;
    }

    const timer = setInterval(() => {
      if (isPausedRef.current || document.hidden) return;
      pendingSecondsRef.current += 1;
      setSecondsWatchedToday((prev) => {
        const next = prev + 1;
        if (!feed?.isParentLoggedIn) {
          const dateKey =
            feed?.watchDate || new Date().toISOString().slice(0, 10);
          try {
            window.localStorage.setItem(
              `childly_demo_watch_${dateKey}`,
              String(next)
            );
          } catch {
            // ignore
          }
        }
        return next;
      });
      if (pendingSecondsRef.current >= 20) {
        flushPendingWatchSeconds();
      }
    }, 1000);

    const onVisibilityOrUnload = () => {
      if (document.hidden) {
        flushPendingWatchSeconds();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityOrUnload);
    window.addEventListener("pagehide", flushPendingWatchSeconds);

    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibilityOrUnload);
      window.removeEventListener("pagehide", flushPendingWatchSeconds);
      flushPendingWatchSeconds();
    };
  }, [
    dailyMinutesLimit,
    timeLimitReached,
    loading,
    videos.length,
    flushPendingWatchSeconds,
    feed?.isParentLoggedIn,
    feed?.watchDate,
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

  // Real-time viewer presence heartbeat (tracks both logged-in & guest viewers for /admin)
  const lastPresencePingRef = useRef<number>(0);
  const viewerKeyRef = useRef<string>("");

  const sendPresenceHeartbeat = useCallback(
    (force = false) => {
      if (typeof window === "undefined") return;
      const now = Date.now();
      if (!force && now - lastPresencePingRef.current < 10000) return;
      if (document.visibilityState === "hidden") return;

      if (!viewerKeyRef.current) {
        viewerKeyRef.current = getOrCreateViewerSessionKey();
      }
      if (!viewerKeyRef.current) return;

      lastPresencePingRef.current = now;
      fetch("/api/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionKey: viewerKeyRef.current,
          currentDay: feed?.effectiveDay ?? getDayOfWeekFromDate(),
          currentTitle: currentVideo?.title ?? "",
        }),
        keepalive: true,
      }).catch(() => {});
    },
    [currentVideo?.title, feed?.effectiveDay]
  );

  useEffect(() => {
    if (loading || !currentVideo) return;
    sendPresenceHeartbeat(lastPresencePingRef.current === 0);
  }, [loading, currentVideo, sendPresenceHeartbeat]);

  useEffect(() => {
    if (!viewerKeyRef.current) {
      viewerKeyRef.current = getOrCreateViewerSessionKey();
    }
    const interval = setInterval(() => {
      sendPresenceHeartbeat(true);
    }, 30000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        sendPresenceHeartbeat(true);
      }
    };

    const onPageHide = () => {
      if (!viewerKeyRef.current) return;
      const payload = JSON.stringify({
        sessionKey: viewerKeyRef.current,
        leaving: true,
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon(
          "/api/presence",
          new Blob([payload], { type: "application/json" })
        );
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [sendPresenceHeartbeat]);

  const sendYouTubeCommand = useCallback(
    (func: string, args: unknown[] = []) => {
      const win = ytIframeRef.current?.contentWindow;
      if (!win) return;
      win.postMessage(JSON.stringify({ event: "command", func, args }), "*");
    },
    []
  );

  // Pause & mute video immediately whenever daily screen-time limit is reached
  useEffect(() => {
    if (!timeLimitReached) return;
    flushPendingWatchSeconds();
    isPausedRef.current = true;
    setIsPaused(true);
    sendYouTubeCommand("pauseVideo");
    sendYouTubeCommand("mute");
  }, [timeLimitReached, flushPendingWatchSeconds, sendYouTubeCommand]);

  // Initialize single persistent YouTube iframe once on client & detect in-app WebViews (Instagram, FB, etc.)
  useEffect(() => {
    if (typeof window !== "undefined") {
      if (!clientOrigin) {
        setClientOrigin(window.location.origin);
      }
      const detectedWebView =
        /instagram|fbav|fban|fb_iab|whatsapp|snapchat|line\/|; wv\)/i.test(
          navigator.userAgent
        );
      isInAppWebViewRef.current = detectedWebView;
      if (detectedWebView) {
        setInAppBrowser(true);
      }
    }
  }, [clientOrigin]);

  useEffect(() => {
    if (bootExternalId || videos.length === 0) return;
    const firstYt = videos.find((v) => v.platform === "YOUTUBE");
    if (firstYt) {
      loadedExternalIdRef.current = firstYt.externalId;
      setBootExternalId(firstYt.externalId);
    }
  }, [bootExternalId, videos]);

  const registerYouTubeListeners = useCallback(() => {
    let attempts = 0;
    const ping = () => {
      if (playerReadyRef.current) return;
      const win = ytIframeRef.current?.contentWindow;
      if (win) {
        win.postMessage(
          JSON.stringify({
            event: "listening",
            id: "childly-yt-player",
            channel: "widget",
          }),
          "*"
        );
      }
      attempts += 1;
      if (attempts < 20) {
        setTimeout(ping, 150);
      }
    };
    ping();
  }, []);

  const activateYouTubeVideo = useCallback(
    (externalId: string) => {
      actualPlayerStateRef.current = -1;
      setIsActiveVideoPlaying(false);
      isPausedRef.current = false;
      setIsPaused(false);
      lastUnmuteRetryRef.current = 0;

      // In-app WebViews (e.g., Instagram bio link) pause videos if unMute runs before iframe gesture unlock
      const keepMuted =
        isMutedRef.current ||
        (isInAppWebViewRef.current && !webViewAudioUnlockedRef.current);
      if (keepMuted && !isMutedRef.current) {
        isMutedRef.current = true;
        setIsMuted(true);
      }

      if (loadedExternalIdRef.current === externalId) {
        if (playerReadyRef.current) {
          sendYouTubeCommand(keepMuted ? "mute" : "unMute");
          sendYouTubeCommand("playVideo");
        }
        return;
      }

      loadedExternalIdRef.current = externalId;

      if (playerReadyRef.current) {
        pendingExternalIdRef.current = null;
        sendYouTubeCommand("loadVideoById", [externalId]);
        sendYouTubeCommand(keepMuted ? "mute" : "unMute");
        sendYouTubeCommand("playVideo");
      } else {
        pendingExternalIdRef.current = externalId;
      }
    },
    [sendYouTubeCommand]
  );

  // Listen to YouTube IFrame postMessage events on the single persistent player
  useEffect(() => {
    function handleYouTubeMessage(e: MessageEvent) {
      if (typeof e.origin === "string" && !e.origin.includes("youtube")) return;
      if (typeof e.data !== "string" || !e.data.startsWith("{")) return;

      try {
        const msg = JSON.parse(e.data) as {
          event?: string;
          info?:
            | number
            | {
                muted?: boolean;
                playerState?: number;
                videoData?: { video_id?: string };
              };
        };

        if (msg.event === "onError") {
          setFallbackActive(true);
          return;
        }

        if (
          msg.event === "onReady" ||
          msg.event === "initialDelivery" ||
          msg.event === "infoDelivery"
        ) {
          const firstReady = !playerReadyRef.current;
          const keepMutedInitial =
            isMutedRef.current ||
            (isInAppWebViewRef.current && !webViewAudioUnlockedRef.current);

          if (firstReady) {
            playerReadyRef.current = true;
            const pendingId = pendingExternalIdRef.current;
            if (pendingId) {
              pendingExternalIdRef.current = null;
              loadedExternalIdRef.current = pendingId;
              sendYouTubeCommand("loadVideoById", [pendingId]);
              sendYouTubeCommand(keepMutedInitial ? "mute" : "unMute");
              if (!isPausedRef.current) {
                sendYouTubeCommand("playVideo");
              }
            } else if (!isPausedRef.current) {
              sendYouTubeCommand(keepMutedInitial ? "mute" : "unMute");
              sendYouTubeCommand("playVideo");
            }
          }

          if (msg.info && typeof msg.info === "object") {
            const incomingVid = msg.info.videoData?.video_id;
            const matchesCurrent =
              !incomingVid ||
              !loadedExternalIdRef.current ||
              incomingVid === loadedExternalIdRef.current;

            if (matchesCurrent && msg.info.muted === false) {
              webViewAudioUnlockedRef.current = true;
              unmuteAttemptAtRef.current = 0;
              if (isMutedRef.current) {
                isMutedRef.current = false;
                setIsMuted(false);
              }
              setShowBrowserAudioHint(false);
            }

            if (typeof msg.info.playerState === "number" && matchesCurrent) {
              actualPlayerStateRef.current = msg.info.playerState;

              // Guard against Android/Instagram WebView pausing playback when unMute is called without iframe tap
              const justTriedUnmute =
                unmuteAttemptAtRef.current > 0 &&
                Date.now() - unmuteAttemptAtRef.current < 1500;
              if (
                justTriedUnmute &&
                !isPausedRef.current &&
                (msg.info.playerState === 2 || msg.info.playerState === -1)
              ) {
                unmuteAttemptAtRef.current = 0;
                isInAppWebViewRef.current = true;
                webViewAudioUnlockedRef.current = false;
                isMutedRef.current = true;
                setIsMuted(true);
                setInAppBrowser(true);
                setShowBrowserAudioHint(true);
                sendYouTubeCommand("mute");
                sendYouTubeCommand("playVideo");
                return;
              }

              if (msg.info.playerState === 1) {
                setIsActiveVideoPlaying(true);
                if (
                  msg.info.muted === true &&
                  !isMutedRef.current &&
                  !isInAppWebViewRef.current
                ) {
                  const now = Date.now();
                  if (
                    lastUnmuteRetryRef.current === 0 ||
                    now - lastUnmuteRetryRef.current > 800
                  ) {
                    lastUnmuteRetryRef.current = now;
                    sendYouTubeCommand("unMute");
                  }
                }
              } else if (msg.info.playerState === 0 && !isPausedRef.current) {
                // Loop Short seamlessly when ended
                sendYouTubeCommand("seekTo", [0, true]);
                sendYouTubeCommand("playVideo");
              }
            }
          }
        }
      } catch {
        // Ignore unrelated postMessages
      }
    }

    window.addEventListener("message", handleYouTubeMessage);
    return () => window.removeEventListener("message", handleYouTubeMessage);
  }, [sendYouTubeCommand]);

  // Safety fallback: reveal video frame after 2s even if a device throttles playerState events
  useEffect(() => {
    if (
      !currentVideo ||
      loading ||
      currentVideo.platform !== "YOUTUBE" ||
      isActiveVideoPlaying
    ) {
      return;
    }
    const t = setTimeout(() => {
      setIsActiveVideoPlaying(true);
    }, 2000);
    return () => clearTimeout(t);
  }, [currentVideo, loading, isActiveVideoPlaying]);

  const showTapIcon = (kind: "play" | "pause") => {
    setTapFeedback(kind);
    setTimeout(() => setTapFeedback(null), 550);
  };

  const handleTogglePlayOrInteract = useCallback(() => {
    if (!currentVideo) return;

    // If paused OR video hasn't entered PLAYING (1) yet, tapping ALWAYS plays (only unmute directly if not an un-unlocked WebView)
    if (isPausedRef.current || actualPlayerStateRef.current !== 1) {
      isPausedRef.current = false;
      setIsPaused(false);
      const canUnmuteViaApi =
        !isInAppWebViewRef.current || webViewAudioUnlockedRef.current;
      if (isMutedRef.current && canUnmuteViaApi) {
        unmuteAttemptAtRef.current = Date.now();
        isMutedRef.current = false;
        setIsMuted(false);
      }
      if (
        playerReadyRef.current &&
        loadedExternalIdRef.current !== currentVideo.externalId
      ) {
        loadedExternalIdRef.current = currentVideo.externalId;
        sendYouTubeCommand("loadVideoById", [currentVideo.externalId]);
      }
      sendYouTubeCommand(
        isMutedRef.current || !canUnmuteViaApi ? "mute" : "unMute"
      );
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
        // In-app WebViews (Instagram/FB) block unmuting unless opened in Chrome/external browser
        if (isInAppWebViewRef.current && !webViewAudioUnlockedRef.current) {
          setShowBrowserAudioHint(true);
          return;
        }
        unmuteAttemptAtRef.current = Date.now();
        isMutedRef.current = false;
        isPausedRef.current = false;
        setIsMuted(false);
        setIsPaused(false);
        setShowBrowserAudioHint(false);
        sendYouTubeCommand("unMute");
        sendYouTubeCommand("playVideo");
      } else {
        unmuteAttemptAtRef.current = 0;
        isMutedRef.current = true;
        setIsMuted(true);
        sendYouTubeCommand("mute");
      }
    },
    [currentVideo?.platform, sendYouTubeCommand]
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

    markSeen(currentVideo.externalId);

    if (feed?.isParentLoggedIn) {
      const flushSecs = pendingSecondsRef.current;
      pendingSecondsRef.current = 0;
      if (flushSecs > 0) {
        fetch("/api/watch-logs", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ addSeconds: flushSecs }),
          keepalive: true,
        }).catch(() => {});
      }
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
    setCurrentIndex(nextIdx);

    if (nextVideo) {
      activateYouTubeVideo(nextVideo.externalId);
    } else {
      sendYouTubeCommand("pauseVideo");
      sendYouTubeCommand("mute");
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
    activateYouTubeVideo,
    sendYouTubeCommand,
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

    setFallbackActive(false);
    isPausedRef.current = false;
    setIsPaused(false);

    const prevIdx = Math.max(0, currentIndex - 1);
    const prevVideo = videosRef.current[prevIdx];
    activeVideoIdRef.current = prevVideo?.id ?? null;
    setCurrentIndex(prevIdx);

    if (prevVideo) {
      activateYouTubeVideo(prevVideo.externalId);
    } else {
      sendYouTubeCommand("pauseVideo");
      sendYouTubeCommand("mute");
    }

    setTimeout(() => {
      transitionLockRef.current = false;
    }, 180);
  }, [currentIndex, activateYouTubeVideo, sendYouTubeCommand]);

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

  // Sliding thumbnail preview window [prev, current, next] while a single persistent YouTube player streams
  const windowStart = Math.max(0, currentIndex - 1);
  const windowEnd = Math.min(videos.length - 1, currentIndex + 1);
  const mountedSlides =
    !loading && currentVideo
      ? videos
          .slice(windowStart, windowEnd + 1)
          .map((video, offset) => ({ video, idx: windowStart + offset }))
      : [];

  const originQuery = clientOrigin
    ? `&origin=${encodeURIComponent(clientOrigin)}`
    : "";
  const persistentYtSrc = bootExternalId
    ? `https://www.youtube.com/embed/${bootExternalId}?enablejsapi=1&autoplay=1&mute=1&playsinline=1&controls=0&fs=0&iv_load_policy=3&disablekb=1&rel=0${originQuery}`
    : "";

  return (
    <div
      onWheel={handleWheel}
      className="flex min-h-[100dvh] flex-col bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40 select-none"
    >
      {/* Distraction-free Kids Header (Sound toggle lives here, never overlapping video!) */}
      <header className="sticky top-0 z-30 border-b border-amber-200/70 bg-[#FFFBF2]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-2 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <ChildlyLogo size="sm" showText={false} interactive={false} />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-stone-900">
                  childly
                </span>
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
            {dailyMinutesLimit > 0 && screenTime.remainingSeconds !== null && (
              <span
                title={`Daily screen-time limit: ${dailyMinutesLimit} min`}
                className={`flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold shadow-sm ${
                  timeLimitReached
                    ? "border-rose-200 bg-rose-50 text-rose-700"
                    : "border-stone-200 bg-white text-stone-700"
                }`}
              >
                <Clock className="h-3 w-3 text-amber-600" />
                {formatRemainingShort(screenTime.remainingSeconds)}
              </span>
            )}

            {!timeLimitReached && currentVideo?.platform === "YOUTUBE" && !fallbackActive && (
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

            <button
              type="button"
              onClick={() => {
                if (currentVideo) markSeen(currentVideo.externalId);
                loadFeed(false);
              }}
              disabled={loading}
              title="Load fresh Shorts"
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

      {/* Open-in-Browser note when opened inside Instagram / Facebook in-app browser */}
      {inAppBrowser && isMuted && (
        <div className="border-b border-amber-200 bg-amber-100/90 px-3 py-1.5 text-center text-[11px] font-bold text-amber-950">
          {showBrowserAudioHint
            ? "Audio is blocked here — tap ⋮ (top right) → Open in Chrome / Browser for sound."
            : "For audio, tap ⋮ (top right) → Open in Chrome / Browser."}
        </div>
      )}

      {/* Main Unlimited Swipeable Shorts Stage */}
      <main className="flex flex-1 flex-col items-center justify-center overflow-hidden px-3 py-2">
        {loading && (
          <div
            className={`flex aspect-[9/16] max-h-[700px] w-auto max-w-full flex-col items-center justify-center rounded-[28px] border border-amber-200 bg-white p-6 text-center shadow-md ${
              inAppBrowser && isMuted
                ? "h-[calc(100dvh-186px)]"
                : "h-[calc(100dvh-154px)]"
            }`}
          >
            <RefreshCw className="mb-3 h-8 w-8 animate-spin text-amber-500" />
            <p className="text-sm font-semibold text-stone-600">
              Loading fresh Shorts...
            </p>
          </div>
        )}

        {timeLimitReached && (
          <div className="mx-auto max-w-md rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-lg">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <Clock className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-extrabold text-stone-900">
              Time&apos;s Up for Today!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-600">
              Great watching today! Your parent set a daily limit of{" "}
              <strong>{dailyMinutesLimit} minutes</strong>. Come back
              tomorrow—or ask a parent to unlock with their PIN.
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
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-600"
            >
              <Lock className="h-3.5 w-3.5" />
              Parent PIN Unlock
            </button>
          </div>
        )}

        {!timeLimitReached && !loading && videos.length === 0 && (
          <div className="mx-auto max-w-md rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-md">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-600">
              <Shield className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-bold text-stone-900">
              No Shorts Match Today&apos;s Filter
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              No YouTube Shorts currently match{" "}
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

        {/* Full-Screen 9:16 Single-Player Sliding Stage + Clean Footer Bar BELOW Frame */}
        {!timeLimitReached && !loading && currentVideo && (
          <div className="flex w-full max-w-[405px] flex-col items-center">
            <div
              ref={stageRef}
              className={`relative aspect-[9/16] max-h-[700px] w-auto max-w-full overflow-hidden rounded-[26px] border-2 border-amber-200 bg-stone-950 shadow-2xl ${
                inAppBrowser && isMuted
                  ? "h-[calc(100dvh-186px)]"
                  : "h-[calc(100dvh-154px)]"
              }`}
            >
              {/* Persistent Audio-Unlocked YouTube Embed (Never unmounted/remounted across Shorts) */}
              {persistentYtSrc && (
                <div
                  style={{
                    transform:
                      currentVideo.platform === "YOUTUBE" && !fallbackActive
                        ? `translate3d(0, ${dragOffsetY}px, 0)`
                        : "translate3d(0, 0, 0)",
                    transition: isDragging
                      ? "none"
                      : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }}
                  className={`absolute inset-0 h-full w-full ${
                    currentVideo.platform === "YOUTUBE" && !fallbackActive
                      ? "z-10 opacity-100"
                      : "pointer-events-none z-0 opacity-0"
                  }`}
                >
                  <iframe
                    ref={ytIframeRef}
                    src={persistentYtSrc}
                    title="childly Shorts Player"
                    onLoad={registerYouTubeListeners}
                    className="h-full w-full border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    onError={() => setFallbackActive(true)}
                  />
                </div>
              )}

              {/* Smooth Thumbnail Slide Stack (tracks finger & covers YouTube pre-play screen until PLAYING) */}
              {mountedSlides.map(({ video, idx }) => {
                const isActive = idx === currentIndex;
                const relativeSlots = idx - currentIndex;
                const slideTransform = `translate3d(0, calc(${relativeSlots * 100}% + ${dragOffsetY}px), 0)`;
                const slideTransition = isDragging
                  ? "none"
                  : "transform 200ms cubic-bezier(0.22, 1, 0.36, 1)";

                const hideThumbnailForActiveYt =
                  isActive &&
                  video.platform === "YOUTUBE" &&
                  !fallbackActive &&
                  isActiveVideoPlaying;

                return (
                  <div
                    key={video.id}
                    style={{
                      transform: slideTransform,
                      transition: slideTransition,
                      willChange: "transform",
                    }}
                    className={`pointer-events-none absolute inset-0 h-full w-full ${
                      isActive ? "z-[15]" : "z-[16]"
                    }`}
                  >
                    {!(isActive && fallbackActive) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://i.ytimg.com/vi/${video.externalId}/hqdefault.jpg`}
                        alt=""
                        aria-hidden="true"
                        className={`h-full w-full object-cover transition-opacity duration-200 ${
                          hideThumbnailForActiveYt ? "opacity-0" : "opacity-100"
                        }`}
                      />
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
                  </div>
                );
              })}

              {/* Clean Paused Scrim (masks YouTube pause HUD & gives clear Play visual) */}
              {isPaused &&
                currentVideo.platform === "YOUTUBE" &&
                !fallbackActive && (
                  <div className="pointer-events-none absolute inset-0 z-[18] flex items-center justify-center bg-black/35 backdrop-blur-[2px]">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-black/65 text-white shadow-lg">
                      <Play className="ml-0.5 h-7 w-7 fill-white" />
                    </div>
                  </div>
                )}

              {/* Unobstructed Full-Screen Swipe & Tap Gesture Layer (always locked on YouTube so clicks never open YouTube) */}
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                className="touch-none absolute inset-0 z-20 cursor-grab active:cursor-grabbing"
              />

              {/* Center Tap Play/Pause Feedback */}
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
                onClick={() => {
                  const nextFallback = !fallbackActive;
                  setFallbackActive(nextFallback);
                  if (!nextFallback && currentVideo.platform === "YOUTUBE") {
                    loadedExternalIdRef.current = null;
                    activateYouTubeVideo(currentVideo.externalId);
                  }
                }}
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
