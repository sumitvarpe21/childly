"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  CalendarDays,
  Film,
  ShieldBan,
  Activity,
  LogOut,
  ArrowLeft,
  Plus,
  CheckCircle2,
  Clock,
  Ban,
  Trash2,
  Youtube,
  Instagram,
  SlidersHorizontal,
  RotateCcw,
  KeyRound,
  Save,
} from "lucide-react";
import {
  CHARACTER_THEMES,
  DAY_LABELS,
  DAYS_OF_WEEK,
  DayOfWeek,
  LANGUAGES,
  PLATFORMS,
} from "@/lib/constants";
import { evaluateVideoEligibility } from "@/lib/filter-engine";
import { parseVideoUrl } from "@/lib/video-url";
import { ParentAuthCard } from "./ParentAuthCard";
import { PinLockModal } from "./PinLockModal";

interface SettingsData {
  dailyClipLimit: number;
  liveDiscoveryEnabled: boolean;
  testDayOverride: DayOfWeek | null;
  effectiveDay: DayOfWeek;
  liveDay: DayOfWeek;
}

interface ScheduleItem {
  id: string;
  dayOfWeek: DayOfWeek;
  themes: string[];
  allowedLanguages: string[];
  allowedPlatforms: string[];
  dailyClipLimitOverride: number | null;
  description: string;
}

interface AnnotatedVideo {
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
  approvalStatus: "APPROVED" | "PENDING" | "BLOCKED";
  tags: string;
  eligibleToday: boolean;
  blockedByRules: Array<{ id: string; ruleType: string; value: string }>;
  filterReasons: string[];
}

interface BlockRuleItem {
  id: string;
  ruleType: "VIDEO_ID" | "CREATOR" | "KEYWORD";
  value: string;
  reason: string | null;
  isActive: boolean;
}

interface WatchLogItem {
  id: string;
  videoId: string | null;
  externalId: string | null;
  dayOfWeek: string;
  watchDate: string;
  theme: string;
  watchedAt: string;
  video: {
    title: string;
    creatorName: string;
    platform: string;
    language: string;
    sourceUrl?: string;
  };
}

interface WatchSummary {
  watchDate: string;
  effectiveDay: DayOfWeek;
  clipsWatchedToday: number;
  todayLogs: WatchLogItem[];
  recentLogs: WatchLogItem[];
}

type TabKey = "catalog" | "schedule" | "blocklist" | "activity";

function recomputeAnnotations(
  videoList: AnnotatedVideo[],
  schedules: ScheduleItem[],
  rules: BlockRuleItem[],
  effectiveDay: DayOfWeek
): AnnotatedVideo[] {
  const daySch = schedules.find((s) => s.dayOfWeek === effectiveDay);
  const scheduleCfg = daySch
    ? {
        dayOfWeek: daySch.dayOfWeek,
        themes: JSON.stringify(daySch.themes),
        allowedLanguages: JSON.stringify(daySch.allowedLanguages),
        allowedPlatforms: JSON.stringify(daySch.allowedPlatforms),
        description: daySch.description,
      }
    : null;

  return videoList.map((v) => {
    const res = evaluateVideoEligibility(v, scheduleCfg, rules);
    return {
      ...v,
      eligibleToday: res.eligible,
      blockedByRules: res.blockedByRules,
      filterReasons: res.reasons,
    };
  });
}

export function ParentDashboardView() {
  const [authStatus, setAuthStatus] = useState<
    "checking" | "unauthenticated" | "pin_locked" | "authorized"
  >("checking");
  const [parentUser, setParentUser] = useState<{
    id: string;
    name: string;
    email: string;
  } | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("catalog");
  const [savingDay, setSavingDay] = useState<DayOfWeek | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Data state
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [videos, setVideos] = useState<AnnotatedVideo[]>([]);
  const [rules, setRules] = useState<BlockRuleItem[]>([]);
  const [watchSummary, setWatchSummary] = useState<WatchSummary | null>(null);

  // Settings form state
  const [newPinInput, setNewPinInput] = useState("");

  // Add video form state
  const [sourceUrl, setSourceUrl] = useState("");
  const [title, setTitle] = useState("");
  const [creatorName, setCreatorName] = useState("");
  const [theme, setTheme] = useState<string>(CHARACTER_THEMES[0]);
  const [language, setLanguage] = useState<string>("ENGLISH");
  const [ageGroup, setAgeGroup] = useState("6-12");
  const [tags, setTags] = useState("");
  const [approvalStatus, setApprovalStatus] = useState<"APPROVED" | "PENDING">(
    "APPROVED"
  );

  // Catalog filter controls
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [themeFilter, setThemeFilter] = useState<string>("ALL");
  const [langFilter, setLangFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Blocklist form state
  const [ruleType, setRuleType] = useState<"KEYWORD" | "CREATOR" | "VIDEO_ID">(
    "KEYWORD"
  );
  const [ruleValue, setRuleValue] = useState("");
  const [ruleReason, setRuleReason] = useState("");

  function showToast(type: "ok" | "err", text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 2800);
  }

  // Single-request bootstrap load (replaces 5 parallel API calls)
  const loadBootstrap = useCallback(async () => {
    setLoadingData(true);
    try {
      const localTestDay =
        typeof window !== "undefined"
          ? window.localStorage.getItem("childly_test_day")
          : null;
      const qs = localTestDay
        ? `?testDay=${encodeURIComponent(localTestDay)}`
        : "";
      const res = await fetch(`/api/parent/bootstrap${qs}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        const errData = await res.json().catch(() => ({}));
        setAuthStatus(
          errData?.code === "PIN_LOCKED" ? "pin_locked" : "unauthenticated"
        );
        return;
      }
      const data = await res.json();
      setParentUser(data.user ?? null);
      setSettings(data.settings);
      setSchedules(data.schedules ?? []);
      setVideos(data.videos ?? []);
      setRules(data.rules ?? []);
      setWatchSummary(data.watchSummary ?? null);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetch("/api/auth/verify-pin", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (!d.authenticated) {
          setAuthStatus("unauthenticated");
          return;
        }
        setParentUser(d.user ?? null);
        if (!d.pinUnlocked) {
          setAuthStatus("pin_locked");
          return;
        }
        setAuthStatus("authorized");
        loadBootstrap();
      })
      .catch(() => setAuthStatus("unauthenticated"));
  }, [loadBootstrap]);

  // Live URL preview when adding a video
  const urlPreview = useMemo(() => {
    if (!sourceUrl.trim()) return null;
    try {
      return { ok: true as const, data: parseVideoUrl(sourceUrl) };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid URL",
      };
    }
  }, [sourceUrl]);

  const filteredVideos = useMemo(() => {
    return videos.filter((v) => {
      if (statusFilter !== "ALL" && v.approvalStatus !== statusFilter)
        return false;
      if (themeFilter !== "ALL" && v.theme !== themeFilter) return false;
      if (langFilter !== "ALL" && v.language !== langFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${v.title} ${v.creatorName} ${v.tags} ${v.theme}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [videos, statusFilter, themeFilter, langFilter, searchQuery]);

  async function handleLockPin() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "lock" }),
    });
    setAuthStatus("pin_locked");
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "signout" }),
    });
    setParentUser(null);
    setAuthStatus("unauthenticated");
  }

  // Per-device Test-Day Simulator (never touches global DB — instant 0ms switch!)
  function handleDeviceTestDayChange(val: string) {
    const nextOverride = (val || null) as DayOfWeek | null;
    if (nextOverride) {
      window.localStorage.setItem("childly_test_day", nextOverride);
      document.cookie = `childly_test_day=${nextOverride}; path=/; max-age=86400; SameSite=Lax`;
    } else {
      window.localStorage.removeItem("childly_test_day");
      document.cookie = "childly_test_day=; path=/; max-age=0; SameSite=Lax";
    }

    if (settings) {
      const nextEffective = nextOverride ?? settings.liveDay;
      setSettings({
        ...settings,
        testDayOverride: nextOverride,
        effectiveDay: nextEffective,
      });
      setVideos((prev) =>
        recomputeAnnotations(prev, schedules, rules, nextEffective)
      );
      showToast(
        "ok",
        nextOverride
          ? `Simulating ${DAY_LABELS[nextOverride]} on this device only.`
          : "Switched back to this device's live day."
      );
    }
  }

  async function handleUpdateSettings(patch: {
    liveDiscoveryEnabled?: boolean;
    newPinCode?: string;
  }) {
    if (patch.liveDiscoveryEnabled !== undefined && settings) {
      setSettings({
        ...settings,
        liveDiscoveryEnabled: patch.liveDiscoveryEnabled,
      });
    }
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Failed to update settings");
      loadBootstrap();
      return;
    }
    setSettings((prev) =>
      prev
        ? {
            ...prev,
            liveDiscoveryEnabled: data.liveDiscoveryEnabled,
          }
        : data
    );
    if (patch.newPinCode) setNewPinInput("");
    showToast("ok", "Settings saved.");
  }

  async function handleResetTodayWatchCount() {
    setWatchSummary((prev) =>
      prev ? { ...prev, clipsWatchedToday: 0, todayLogs: [] } : prev
    );
    const res = await fetch("/api/watch-logs", { method: "DELETE" });
    if (res.ok) {
      showToast("ok", "Today's watch activity cleared.");
    }
  }

  async function handleAddVideo(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/videos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sourceUrl,
        title,
        creatorName,
        theme,
        language,
        ageGroup,
        tags,
        approvalStatus,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Could not add Short / Reel.");
      return;
    }
    const created: AnnotatedVideo = {
      ...data.video,
      eligibleToday: false,
      blockedByRules: [],
      filterReasons: [],
    };
    const effectiveDay = settings?.effectiveDay ?? "MONDAY";
    setVideos((prev) =>
      recomputeAnnotations([created, ...prev], schedules, rules, effectiveDay)
    );
    setSourceUrl("");
    setTitle("");
    setCreatorName("");
    setTags("");
    showToast("ok", "Short / Reel added to catalog.");
  }

  async function handleVideoStatus(
    id: string,
    nextStatus: "APPROVED" | "PENDING" | "BLOCKED"
  ) {
    const effectiveDay = settings?.effectiveDay ?? "MONDAY";
    setVideos((prev) =>
      recomputeAnnotations(
        prev.map((v) =>
          v.id === id ? { ...v, approvalStatus: nextStatus } : v
        ),
        schedules,
        rules,
        effectiveDay
      )
    );
    showToast("ok", `Marked as ${nextStatus}.`);
    const res = await fetch(`/api/videos/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ approvalStatus: nextStatus }),
    });
    if (!res.ok) {
      showToast("err", "Failed to save status change.");
      loadBootstrap();
    }
  }

  async function handleDeleteVideo(id: string) {
    setVideos((prev) => prev.filter((v) => v.id !== id));
    showToast("ok", "Removed from catalog.");
    const res = await fetch(`/api/videos/${id}`, { method: "DELETE" });
    if (!res.ok) {
      showToast("err", "Failed to delete item.");
      loadBootstrap();
    }
  }

  async function handleSaveScheduleDay(item: ScheduleItem) {
    setSavingDay(item.dayOfWeek);
    const effectiveDay = settings?.effectiveDay ?? "MONDAY";
    setVideos((prev) =>
      recomputeAnnotations(prev, schedules, rules, effectiveDay)
    );
    try {
      const res = await fetch(`/api/schedules/${item.dayOfWeek}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themes: item.themes,
          allowedLanguages: item.allowedLanguages,
          allowedPlatforms: item.allowedPlatforms,
          dailyClipLimitOverride: item.dailyClipLimitOverride,
          description: item.description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Failed to save schedule.");
        return;
      }
      showToast("ok", `Saved ${DAY_LABELS[item.dayOfWeek]}'s schedule.`);
    } finally {
      setSavingDay(null);
    }
  }

  function toggleScheduleArrayValue(
    day: DayOfWeek,
    field: "themes" | "allowedLanguages" | "allowedPlatforms",
    val: string
  ) {
    setSchedules((prev) =>
      prev.map((item) => {
        if (item.dayOfWeek !== day) return item;
        const list = item[field];
        const exists = list.includes(val);
        return {
          ...item,
          [field]: exists ? list.filter((x) => x !== val) : [...list, val],
        };
      })
    );
  }

  async function handleQuickBlockFromLog(
    ruleTypeToAdd: "VIDEO_ID" | "CREATOR",
    value: string,
    reason: string
  ) {
    const res = await fetch("/api/blocklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ruleType: ruleTypeToAdd, value, reason }),
    });
    const data = await res.json();
    if (res.ok && data.rule) {
      const nextRules = [data.rule, ...rules];
      setRules(nextRules);
      const effectiveDay = settings?.effectiveDay ?? "MONDAY";
      setVideos((prev) =>
        recomputeAnnotations(prev, schedules, nextRules, effectiveDay)
      );
      showToast("ok", `Blocked ${ruleTypeToAdd.toLowerCase()}: ${value}`);
    }
  }

  async function handleAddBlockRule(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/blocklist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ruleType,
        value: ruleValue,
        reason: ruleReason,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Failed to add blocklist rule.");
      return;
    }
    const nextRules = [data.rule, ...rules];
    setRules(nextRules);
    const effectiveDay = settings?.effectiveDay ?? "MONDAY";
    setVideos((prev) =>
      recomputeAnnotations(prev, schedules, nextRules, effectiveDay)
    );
    setRuleValue("");
    setRuleReason("");
    showToast("ok", "Blocklist rule activated.");
  }

  async function handleToggleBlockRule(id: string, isActive: boolean) {
    const nextRules = rules.map((r) => (r.id === id ? { ...r, isActive } : r));
    setRules(nextRules);
    const effectiveDay = settings?.effectiveDay ?? "MONDAY";
    setVideos((prev) =>
      recomputeAnnotations(prev, schedules, nextRules, effectiveDay)
    );
    await fetch(`/api/blocklist/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
  }

  async function handleDeleteBlockRule(id: string) {
    const nextRules = rules.filter((r) => r.id !== id);
    setRules(nextRules);
    const effectiveDay = settings?.effectiveDay ?? "MONDAY";
    setVideos((prev) =>
      recomputeAnnotations(prev, schedules, nextRules, effectiveDay)
    );
    showToast("ok", "Blocklist rule deleted.");
    await fetch(`/api/blocklist/${id}`, { method: "DELETE" });
  }

  if (authStatus === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFBF2]">
        <p className="text-sm font-semibold text-stone-500">
          Checking Parent session...
        </p>
      </div>
    );
  }

  if (authStatus === "unauthenticated") {
    return (
      <ParentAuthCard
        onSuccess={() => {
          setAuthStatus("authorized");
          loadBootstrap();
        }}
      />
    );
  }

  if (authStatus === "pin_locked") {
    return (
      <PinLockModal
        inline
        isOpen
        title="Parent Dashboard Locked"
        subtitle={
          parentUser
            ? `Signed in as ${parentUser.email} • Enter your PIN`
            : "Enter your 4–6 digit Kids-Lock PIN"
        }
        onSuccess={() => {
          setAuthStatus("authorized");
          loadBootstrap();
        }}
        onSignOut={handleSignOut}
      />
    );
  }

  const eligibleTodayCount = videos.filter((v) => v.eligibleToday).length;

  return (
    <div className="min-h-screen bg-[#FFFBF2] pb-16">
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 rounded-2xl px-4 py-3 text-xs font-bold text-white shadow-lg ${
            toast.type === "ok" ? "bg-emerald-600" : "bg-rose-600"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Parent Top Header */}
      <header className="sticky top-0 z-30 border-b border-amber-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-lg font-extrabold text-stone-900">
                  childly
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  Parent Dashboard
                </span>
                {parentUser && (
                  <span className="hidden rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 sm:inline">
                    {parentUser.name} ({parentUser.email})
                  </span>
                )}
              </div>
              <p className="text-xs text-stone-500">
                Active Day (This Device):{" "}
                <strong className="text-stone-800">
                  {settings ? DAY_LABELS[settings.effectiveDay] : "..."}
                </strong>
                {settings?.testDayOverride && " (Simulated)"} •{" "}
                {loadingData
                  ? "Loading..."
                  : `${eligibleTodayCount} curated clips today`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/watch"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Open Kids Mode
            </Link>
            <button
              type="button"
              onClick={handleLockPin}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Lock PIN
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6">
        {/* Quick Controls Strip */}
        {settings && (
          <section className="mb-6 grid gap-3 rounded-3xl border border-amber-200 bg-white p-4 shadow-sm md:grid-cols-3">
            {/* Per-Device Test Day Simulator */}
            <div className="rounded-2xl bg-amber-50/70 p-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-600" />
                Test-Day Simulator (This Device Only)
              </label>
              <select
                value={settings.testDayOverride ?? ""}
                onChange={(e) => handleDeviceTestDayChange(e.target.value)}
                className="w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 outline-none focus:border-amber-500"
              >
                <option value="">
                  Use Live Day ({DAY_LABELS[settings.liveDay]})
                </option>
                {DAYS_OF_WEEK.map((d) => (
                  <option key={d} value={d}>
                    Simulate {DAY_LABELS[d]}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-stone-500">
                Only previews on this browser—other devices stay on live day.
              </p>
            </div>

            {/* Unlimited Filtered Feed Mode */}
            <div className="rounded-2xl bg-emerald-50/70 p-3.5">
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-800">
                <span>Unlimited Filtered Feed Mode</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  No Daily Cap
                </span>
              </label>
              <select
                value={settings.liveDiscoveryEnabled ? "LIVE" : "CATALOG"}
                onChange={(e) =>
                  handleUpdateSettings({
                    liveDiscoveryEnabled: e.target.value === "LIVE",
                  })
                }
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 outline-none focus:border-emerald-500"
              >
                <option value="LIVE">
                  Curated + Real-Time Filtered Shorts (Unlimited)
                </option>
                <option value="CATALOG">
                  Parent-Approved Catalog Only (Unlimited)
                </option>
              </select>
              <p className="mt-1 text-[11px] text-stone-500">
                Filters real-time Shorts by today&apos;s theme &amp; blocklist.
              </p>
            </div>

            {/* Update Parent PIN */}
            <div className="rounded-2xl bg-stone-50 p-3.5">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <KeyRound className="h-3.5 w-3.5 text-stone-600" />
                Change Parent PIN (4–6 digits)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="New PIN"
                  value={newPinInput}
                  onChange={(e) =>
                    setNewPinInput(e.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
                />
                <button
                  type="button"
                  disabled={newPinInput.length < 4}
                  onClick={() =>
                    handleUpdateSettings({ newPinCode: newPinInput })
                  }
                  className="rounded-xl bg-stone-800 px-3 py-2 text-xs font-bold text-white hover:bg-stone-900 disabled:opacity-40"
                >
                  Update
                </button>
              </div>
            </div>
          </section>
        )}

        {/* Navigation Tabs */}
        <div className="mb-6 flex flex-wrap gap-2">
          {[
            {
              key: "catalog" as const,
              label: `Shorts & Reels (${videos.length})`,
              icon: Film,
            },
            {
              key: "schedule" as const,
              label: "Weekly Schedule (Mon–Sun)",
              icon: CalendarDays,
            },
            {
              key: "blocklist" as const,
              label: `Blocklist Rules (${rules.filter((r) => r.isActive).length})`,
              icon: ShieldBan,
            },
            {
              key: "activity" as const,
              label: "Watch Activity Log",
              icon: Activity,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
                  active
                    ? "bg-amber-500 text-white shadow-sm"
                    : "border border-stone-200 bg-white text-stone-700 hover:bg-amber-50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: SHORTS & REELS CATALOG */}
        {activeTab === "catalog" && (
          <div className="space-y-6">
            <form
              onSubmit={handleAddVideo}
              className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm"
            >
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
                <Plus className="h-4 w-4 text-amber-600" />
                Add Public YouTube Short or Instagram Reel (Shorts &amp; Reels
                Only)
              </h2>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Shorts / Reel URL (youtube.com/shorts/... or
                    instagram.com/reel/... — full videos rejected)
                  </label>
                  <input
                    type="text"
                    required
                    value={sourceUrl}
                    onChange={(e) => setSourceUrl(e.target.value)}
                    placeholder="https://www.youtube.com/shorts/Tf1sAMgOkJc or https://www.instagram.com/reel/..."
                    className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-500"
                  />
                  {urlPreview && (
                    <p
                      className={`mt-1 text-[11px] font-semibold ${
                        urlPreview.ok ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {urlPreview.ok
                        ? `Normalized ${urlPreview.data.platform} ID: ${urlPreview.data.externalId} → Embed: ${urlPreview.data.embedUrl}`
                        : urlPreview.error}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Short / Reel Title
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Sant Dnyaneshwar Moral Story"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Creator / Channel Name
                  </label>
                  <input
                    type="text"
                    required
                    value={creatorName}
                    onChange={(e) => setCreatorName(e.target.value)}
                    placeholder="e.g. @SanskarStories"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Character Theme
                  </label>
                  <select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs"
                  >
                    {CHARACTER_THEMES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs"
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l} value={l}>
                          {l}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Age Group
                    </label>
                    <input
                      type="text"
                      value={ageGroup}
                      onChange={(e) => setAgeGroup(e.target.value)}
                      className="w-full rounded-xl border border-stone-200 px-2.5 py-2 text-xs"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Status
                    </label>
                    <select
                      value={approvalStatus}
                      onChange={(e) =>
                        setApprovalStatus(
                          e.target.value as "APPROVED" | "PENDING"
                        )
                      }
                      className="w-full rounded-xl border border-stone-200 bg-white px-2.5 py-2 text-xs"
                    >
                      <option value="APPROVED">APPROVED</option>
                      <option value="PENDING">PENDING</option>
                    </select>
                  </div>
                </div>

                <div className="md:col-span-2 flex flex-wrap items-end justify-between gap-3">
                  <div className="flex-1 min-w-[220px]">
                    <label className="mb-1 block text-xs font-bold text-stone-700">
                      Tags (comma-separated)
                    </label>
                    <input
                      type="text"
                      value={tags}
                      onChange={(e) => setTags(e.target.value)}
                      placeholder="kindness,history,marathi"
                      className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-600"
                  >
                    <Plus className="h-4 w-4" />
                    Add to Catalog
                  </button>
                </div>
              </div>
            </form>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-stone-200 bg-white p-3">
              <input
                type="text"
                placeholder="Search title, creator, or tag..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="min-w-[180px] flex-1 rounded-xl border border-stone-200 px-3 py-2 text-xs"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="ALL">All Statuses</option>
                <option value="APPROVED">APPROVED</option>
                <option value="PENDING">PENDING</option>
                <option value="BLOCKED">BLOCKED</option>
              </select>
              <select
                value={themeFilter}
                onChange={(e) => setThemeFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="ALL">All Themes</option>
                {CHARACTER_THEMES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <select
                value={langFilter}
                onChange={(e) => setLangFilter(e.target.value)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="ALL">All Languages</option>
                {LANGUAGES.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            {/* Catalog List */}
            <div className="grid gap-3 md:grid-cols-2">
              {filteredVideos.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-4 shadow-sm"
                >
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                          {v.platform === "YOUTUBE" ? (
                            <Youtube className="h-3 w-3 text-red-600" />
                          ) : (
                            <Instagram className="h-3 w-3 text-pink-600" />
                          )}
                          {v.platform}
                        </span>
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                          {v.language}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            v.approvalStatus === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : v.approvalStatus === "PENDING"
                                ? "bg-amber-100 text-amber-800"
                                : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {v.approvalStatus}
                        </span>
                      </div>

                      {v.eligibleToday ? (
                        <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white">
                          Showing Today
                        </span>
                      ) : (
                        <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700">
                          Filtered Out Today
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-stone-900">
                      {v.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {v.creatorName} • {v.theme}
                    </p>
                    {v.tags && (
                      <p className="mt-1 text-[11px] text-stone-400">
                        Tags: {v.tags}
                      </p>
                    )}

                    {!v.eligibleToday && v.filterReasons.length > 0 && (
                      <div className="mt-2 rounded-xl bg-stone-50 p-2 text-[11px] text-stone-600">
                        <strong>Why hidden in Kids Mode today:</strong>{" "}
                        {v.filterReasons.join("; ")}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleVideoStatus(v.id, "APPROVED")}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                          v.approvalStatus === "APPROVED"
                            ? "bg-emerald-600 text-white"
                            : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVideoStatus(v.id, "PENDING")}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                          v.approvalStatus === "PENDING"
                            ? "bg-amber-500 text-white"
                            : "bg-amber-50 text-amber-700 hover:bg-amber-100"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        Pending
                      </button>
                      <button
                        type="button"
                        onClick={() => handleVideoStatus(v.id, "BLOCKED")}
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition ${
                          v.approvalStatus === "BLOCKED"
                            ? "bg-rose-600 text-white"
                            : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                        }`}
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Block
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleDeleteVideo(v.id)}
                      aria-label="Delete video"
                      className="rounded-xl p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: WEEKLY SCHEDULE BUILDER */}
        {activeTab === "schedule" && (
          <div className="grid gap-4 md:grid-cols-2">
            {schedules.map((sch) => {
              const isEffective = settings?.effectiveDay === sch.dayOfWeek;
              const isSaving = savingDay === sch.dayOfWeek;
              return (
                <div
                  key={sch.dayOfWeek}
                  className={`rounded-3xl border bg-white p-5 shadow-sm ${
                    isEffective
                      ? "border-amber-400 ring-2 ring-amber-100"
                      : "border-stone-200"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-stone-900">
                        {DAY_LABELS[sch.dayOfWeek]}
                      </h3>
                      {isEffective && (
                        <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white">
                          Active in Kids Mode
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleSaveScheduleDay(sch)}
                      className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-60"
                    >
                      <Save className="h-3.5 w-3.5" />
                      {isSaving ? "Saving..." : "Save Day"}
                    </button>
                  </div>

                  {/* Themes */}
                  <div className="mb-3">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                      Assigned Character Themes
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {CHARACTER_THEMES.map((t) => {
                        const selected = sch.themes.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() =>
                              toggleScheduleArrayValue(
                                sch.dayOfWeek,
                                "themes",
                                t
                              )
                            }
                            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                              selected
                                ? "bg-amber-500 text-white"
                                : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                            }`}
                          >
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Languages & Platforms */}
                  <div className="mb-3 grid grid-cols-2 gap-3">
                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                        Languages
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {LANGUAGES.map((l) => {
                          const selected = sch.allowedLanguages.includes(l);
                          return (
                            <button
                              key={l}
                              type="button"
                              onClick={() =>
                                toggleScheduleArrayValue(
                                  sch.dayOfWeek,
                                  "allowedLanguages",
                                  l
                                )
                              }
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                                selected
                                  ? "bg-emerald-600 text-white"
                                  : "bg-stone-100 text-stone-500"
                              }`}
                            >
                              {l}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-500">
                        Platforms
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {PLATFORMS.map((p) => {
                          const selected = sch.allowedPlatforms.includes(p);
                          return (
                            <button
                              key={p}
                              type="button"
                              onClick={() =>
                                toggleScheduleArrayValue(
                                  sch.dayOfWeek,
                                  "allowedPlatforms",
                                  p
                                )
                              }
                              className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                                selected
                                  ? "bg-indigo-600 text-white"
                                  : "bg-stone-100 text-stone-500"
                              }`}
                            >
                              {p}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={sch.description}
                    onChange={(e) =>
                      setSchedules((prev) =>
                        prev.map((item) =>
                          item.dayOfWeek === sch.dayOfWeek
                            ? { ...item, description: e.target.value }
                            : item
                        )
                      )
                    }
                    placeholder="Short parent note for Kids Mode header..."
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs text-stone-700"
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 3: BLOCKLIST RULES */}
        {activeTab === "blocklist" && (
          <div className="space-y-5">
            <form
              onSubmit={handleAddBlockRule}
              className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm"
            >
              <h2 className="mb-3 text-base font-bold text-stone-900">
                Add Blocklist / Content Filter Rule
              </h2>
              <div className="grid gap-3 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Rule Type
                  </label>
                  <select
                    value={ruleType}
                    onChange={(e) =>
                      setRuleType(
                        e.target.value as "KEYWORD" | "CREATOR" | "VIDEO_ID"
                      )
                    }
                    className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold"
                  >
                    <option value="KEYWORD">Blocked Keyword</option>
                    <option value="CREATOR">Blocked Creator/Channel</option>
                    <option value="VIDEO_ID">Blocked Video URL / ID</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Value
                  </label>
                  <input
                    type="text"
                    required
                    value={ruleValue}
                    onChange={(e) => setRuleValue(e.target.value)}
                    placeholder={
                      ruleType === "KEYWORD"
                        ? "e.g. prank"
                        : ruleType === "CREATOR"
                          ? "e.g. @noisypranks"
                          : "Paste URL or Video ID"
                    }
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-stone-700">
                    Reason (Optional)
                  </label>
                  <input
                    type="text"
                    value={ruleReason}
                    onChange={(e) => setRuleReason(e.target.value)}
                    placeholder="e.g. Crude humor"
                    className="w-full rounded-xl border border-stone-200 px-3 py-2 text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    Add Block Rule
                  </button>
                </div>
              </div>
            </form>

            <div className="space-y-2.5">
              {rules.map((rule) => (
                <div
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-sm"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                        {rule.ruleType}
                      </span>
                      <span className="text-sm font-bold text-stone-900">
                        {rule.value}
                      </span>
                      {!rule.isActive && (
                        <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-500">
                          Paused
                        </span>
                      )}
                    </div>
                    {rule.reason && (
                      <p className="mt-0.5 text-xs text-stone-500">
                        {rule.reason}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleToggleBlockRule(rule.id, !rule.isActive)
                      }
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        rule.isActive
                          ? "bg-stone-100 text-stone-700 hover:bg-stone-200"
                          : "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                      }`}
                    >
                      {rule.isActive ? "Pause" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBlockRule(rule.id)}
                      className="rounded-xl p-1.5 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: WATCH ACTIVITY LOG */}
        {activeTab === "activity" && watchSummary && (
          <div className="space-y-5">
            <div className="grid gap-3 md:grid-cols-3">
              <div className="rounded-3xl border border-amber-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold text-stone-500">
                  Shorts &amp; Reels Watched Today ({watchSummary.watchDate})
                </p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  {watchSummary.clipsWatchedToday}
                </p>
              </div>
              <div className="rounded-3xl border border-emerald-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold text-stone-500">
                  Watch Allowance
                </p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                  Unlimited (Filtered)
                </p>
              </div>
              <div className="flex items-center justify-between rounded-3xl border border-stone-200 bg-white p-4 shadow-sm">
                <div>
                  <p className="text-xs font-bold text-stone-500">
                    Active Day (This Device)
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-amber-700">
                    {DAY_LABELS[watchSummary.effectiveDay]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetTodayWatchCount}
                  className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear Today
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="mb-3 text-base font-bold text-stone-900">
                Today&apos;s Played Shorts &amp; Reels
              </h2>
              {watchSummary.todayLogs.length === 0 ? (
                <p className="text-xs text-stone-500">
                  No Shorts or Reels have been watched today yet.
                </p>
              ) : (
                <div className="space-y-2">
                  {watchSummary.todayLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-stone-50 px-4 py-2.5"
                    >
                      <div>
                        <p className="text-xs font-bold text-stone-900">
                          {log.video.title}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {log.video.creatorName} • {log.theme} •{" "}
                          {new Date(log.watchedAt).toLocaleTimeString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {log.externalId && (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickBlockFromLog(
                                "VIDEO_ID",
                                log.externalId!,
                                "Blocked from Watch Activity Log"
                              )
                            }
                            className="rounded-xl bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                          >
                            Block Short
                          </button>
                        )}
                        {log.video.creatorName && (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickBlockFromLog(
                                "CREATOR",
                                log.video.creatorName,
                                "Blocked creator from Watch Activity Log"
                              )
                            }
                            className="rounded-xl bg-stone-200 px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-300"
                          >
                            Block Creator
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
