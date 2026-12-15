"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ShieldBan,
  Activity,
  LogOut,
  ArrowLeft,
  Plus,
  CheckCircle2,
  Trash2,
  Youtube,
  SlidersHorizontal,
  RotateCcw,
  KeyRound,
  Save,
  ShieldCheck,
  ExternalLink,
  MailCheck,
  Pencil,
  RefreshCw,
  Clock,
} from "lucide-react";
import {
  CHARACTER_THEMES,
  DAY_LABELS,
  DAYS_OF_WEEK,
  DayOfWeek,
  LANGUAGES,
} from "@/lib/constants";
import {
  formatMinutesWatched,
  SCREEN_TIME_PRESETS,
} from "@/lib/screen-time";
import { ChildlyLogo } from "./ChildlyLogo";
import { ParentAuthCard } from "./ParentAuthCard";
import { ParentOnboardingWizard } from "./ParentOnboardingWizard";
import { PinLockModal } from "./PinLockModal";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

interface SettingsData {
  dailyClipLimit: number;
  dailyMinutesLimit?: number;
  dailySecondsWatched?: number;
  liveDiscoveryEnabled: boolean;
  trustedChannelsOnly: boolean;
  onboardingCompleted?: boolean;
  emailDeliveryConfigured?: boolean;
  paymentsConfigured?: boolean;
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

interface TrustedChannelItem {
  id: string;
  channelId: string | null;
  handle: string | null;
  channelTitle: string;
  channelUrl: string;
  isDefault?: boolean;
  isActive?: boolean;
  createdAt: string;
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
  dailyMinutesLimit?: number;
  dailySecondsWatched?: number;
  todayLogs: WatchLogItem[];
  recentLogs: WatchLogItem[];
}

type TabKey = "channels" | "schedule" | "blocklist" | "activity";

export function ParentDashboardView() {
  const [authStatus, setAuthStatus] = useState<
    "checking" | "unauthenticated" | "pin_locked" | "authorized"
  >("checking");
  const [parentUser, setParentUser] = useState<{
    id: string;
    name: string;
    email: string;
    emailVerified?: boolean;
    planTier?: string;
    planExpiresAt?: string | null;
  } | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [verifyCodeInput, setVerifyCodeInput] = useState("");
  const [sendingVerify, setSendingVerify] = useState(false);
  const [submittingVerify, setSubmittingVerify] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>("channels");
  const [savingDay, setSavingDay] = useState<DayOfWeek | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Data state
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [trustedChannels, setTrustedChannels] = useState<TrustedChannelItem[]>(
    []
  );
  const [maxTrustedChannels, setMaxTrustedChannels] = useState(5);
  const [defaultChannelsCount, setDefaultChannelsCount] = useState(0);
  const [rules, setRules] = useState<BlockRuleItem[]>([]);
  const [watchSummary, setWatchSummary] = useState<WatchSummary | null>(null);

  // Settings form state
  const [newPinInput, setNewPinInput] = useState("");

  // Add / edit trusted channel form state
  const [channelInput, setChannelInput] = useState("");
  const [addingChannel, setAddingChannel] = useState(false);
  const [syncingDefaults, setSyncingDefaults] = useState(false);
  const [editingChannelId, setEditingChannelId] = useState<string | null>(null);
  const [editChannelTitle, setEditChannelTitle] = useState("");
  const [editChannelInput, setEditChannelInput] = useState("");
  const [savingChannelEdit, setSavingChannelEdit] = useState(false);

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
      if (data.settings && data.settings.onboardingCompleted === false) {
        setShowOnboarding(true);
      }
      setSchedules(data.schedules ?? []);
      setTrustedChannels(data.trustedChannels ?? []);
      setMaxTrustedChannels(data.maxTrustedChannels ?? 5);
      setDefaultChannelsCount(data.defaultChannelsCount ?? 0);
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
    trustedChannelsOnly?: boolean;
    onboardingCompleted?: boolean;
    dailyMinutesLimit?: number;
    newPinCode?: string;
  }) {
    if (settings) {
      setSettings({
        ...settings,
        ...(patch.liveDiscoveryEnabled !== undefined
          ? { liveDiscoveryEnabled: patch.liveDiscoveryEnabled }
          : {}),
        ...(patch.trustedChannelsOnly !== undefined
          ? { trustedChannelsOnly: patch.trustedChannelsOnly }
          : {}),
        ...(patch.dailyMinutesLimit !== undefined
          ? { dailyMinutesLimit: patch.dailyMinutesLimit }
          : {}),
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
            trustedChannelsOnly: data.trustedChannelsOnly,
            dailyMinutesLimit: data.dailyMinutesLimit,
            dailySecondsWatched: data.dailySecondsWatched,
          }
        : data
    );
    if (patch.dailyMinutesLimit !== undefined) {
      setWatchSummary((prev) =>
        prev
          ? { ...prev, dailyMinutesLimit: data.dailyMinutesLimit }
          : prev
      );
    }
    if (patch.newPinCode) setNewPinInput("");
    showToast("ok", "Settings saved.");
  }

  async function handleQuickAddChannelFromWizard(input: string): Promise<boolean> {
    const res = await fetch("/api/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channelInput: input }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast("err", data.error || "Could not add YouTube channel.");
      return false;
    }
    setTrustedChannels((prev) => [data.channel, ...prev]);
    showToast("ok", `Added ${data.channel.channelTitle}.`);
    return true;
  }

  async function handleCompleteOnboarding(result: {
    allowedLanguages: string[];
    trustedChannelsOnly: boolean;
    dailyMinutesLimit: number;
  }) {
    const schRes = await fetch("/api/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ allowedLanguages: result.allowedLanguages }),
    });
    if (schRes.ok) {
      const schData = await schRes.json();
      if (Array.isArray(schData.schedules)) {
        setSchedules(schData.schedules);
      }
    }
    await handleUpdateSettings({
      trustedChannelsOnly: result.trustedChannelsOnly,
      dailyMinutesLimit: result.dailyMinutesLimit,
      onboardingCompleted: true,
    });
    setSettings((prev) =>
      prev ? { ...prev, onboardingCompleted: true } : prev
    );
  }

  async function handleSkipOnboarding() {
    setShowOnboarding(false);
    await handleUpdateSettings({ onboardingCompleted: true });
  }

  async function handleResetTodayWatchCount() {
    setWatchSummary((prev) =>
      prev
        ? { ...prev, clipsWatchedToday: 0, dailySecondsWatched: 0, todayLogs: [] }
        : prev
    );
    setSettings((prev) => (prev ? { ...prev, dailySecondsWatched: 0 } : prev));
    const res = await fetch("/api/watch-logs", { method: "DELETE" });
    if (res.ok) {
      showToast("ok", "Today's watch activity and timer cleared.");
    }
  }

  async function handleAddChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!channelInput.trim() || addingChannel) return;
    setAddingChannel(true);
    try {
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channelInput: channelInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Could not add YouTube channel.");
        return;
      }
      setTrustedChannels((prev) => [data.channel, ...prev]);
      setChannelInput("");
      showToast(
        "ok",
        `Added ${data.channel.channelTitle} to your trusted channels.`
      );
    } finally {
      setAddingChannel(false);
    }
  }

  async function handleDeleteChannel(id: string) {
    const prev = trustedChannels;
    setTrustedChannels((list) => list.filter((c) => c.id !== id));
    const res = await fetch(`/api/channels/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setTrustedChannels(prev);
      showToast("err", "Failed to remove trusted channel.");
      return;
    }
    showToast("ok", "Channel removed from your trusted list.");
  }

  async function handleSyncDefaultChannels() {
    if (syncingDefaults) return;
    setSyncingDefaults(true);
    try {
      const res = await fetch("/api/channels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SYNC_DEFAULTS" }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Could not sync default channels.");
        return;
      }
      setTrustedChannels(data.channels ?? []);
      showToast("ok", "Synced Admin default channels into your editable list.");
    } finally {
      setSyncingDefaults(false);
    }
  }

  async function handleToggleChannelActive(ch: TrustedChannelItem) {
    const nextActive = ch.isActive === false;
    setTrustedChannels((prev) =>
      prev.map((item) =>
        item.id === ch.id ? { ...item, isActive: nextActive } : item
      )
    );
    const res = await fetch(`/api/channels/${ch.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextActive }),
    });
    if (!res.ok) {
      loadBootstrap();
      showToast("err", "Could not update channel status.");
      return;
    }
    showToast("ok", nextActive ? "Channel activated." : "Channel paused.");
  }

  async function handleSaveChannelEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingChannelId || savingChannelEdit) return;
    setSavingChannelEdit(true);
    try {
      const res = await fetch(`/api/channels/${editingChannelId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channelTitle: editChannelTitle.trim(),
          ...(editChannelInput.trim()
            ? { channelInput: editChannelInput.trim() }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("err", data.error || "Could not update channel.");
        return;
      }
      setTrustedChannels((prev) =>
        prev.map((item) => (item.id === editingChannelId ? data.channel : item))
      );
      setEditingChannelId(null);
      setEditChannelTitle("");
      setEditChannelInput("");
      showToast("ok", "Channel updated.");
    } finally {
      setSavingChannelEdit(false);
    }
  }

  async function handleSendEmailVerification() {
    if (!parentUser || sendingVerify) return;
    setSendingVerify(true);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: parentUser.email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("err", data.error || "Could not send verification email.");
        return;
      }
      showToast("ok", "Sent 6-digit verification code to your email.");
    } finally {
      setSendingVerify(false);
    }
  }

  async function handleVerifyEmailInline(e: React.FormEvent) {
    e.preventDefault();
    if (!parentUser || submittingVerify) return;
    setSubmittingVerify(true);
    try {
      const res = await fetch("/api/auth/verify-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: parentUser.email,
          code: verifyCodeInput.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast("err", data.error || "Invalid verification code.");
        return;
      }
      setParentUser((prev) =>
        prev ? { ...prev, emailVerified: true } : prev
      );
      setVerifyCodeInput("");
      showToast("ok", "Email verified!");
    } finally {
      setSubmittingVerify(false);
    }
  }

  async function handleSaveScheduleDay(item: ScheduleItem) {
    setSavingDay(item.dayOfWeek);
    try {
      const res = await fetch(`/api/schedules/${item.dayOfWeek}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          themes: item.themes,
          allowedLanguages: item.allowedLanguages,
          allowedPlatforms: ["YOUTUBE"],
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
    setRuleValue("");
    setRuleReason("");
    showToast("ok", "Blocklist rule activated.");
  }

  async function handleToggleBlockRule(id: string, isActive: boolean) {
    const nextRules = rules.map((r) => (r.id === id ? { ...r, isActive } : r));
    setRules(nextRules);
    await fetch(`/api/blocklist/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive }),
    });
  }

  async function handleDeleteBlockRule(id: string) {
    const nextRules = rules.filter((r) => r.id !== id);
    setRules(nextRules);
    showToast("ok", "Blocklist rule deleted.");
    await fetch(`/api/blocklist/${id}`, { method: "DELETE" });
  }

  if (authStatus === "checking") {
    return (
      <div className="flex min-h-screen flex-col bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40">
        <SiteHeader />
        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <p className="text-sm font-semibold text-stone-500">
            Checking Parent session...
          </p>
        </main>
        <SiteFooter />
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
      <div className="flex min-h-screen flex-col bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40">
        <SiteHeader />
        <main className="flex flex-1 items-center justify-center px-4 py-8 sm:py-12">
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
        </main>
        <SiteFooter />
      </div>
    );
  }

  const customChannelsCount = trustedChannels.filter((c) => !c.isDefault).length;
  const activeChannelsCount = trustedChannels.filter(
    (c) => c.isActive !== false
  ).length;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#FFFBF2]">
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
            <ChildlyLogo size="sm" showText={false} />
            <div>
              <div className="flex items-center gap-2">
                <Link
                  href="/"
                  className="text-lg font-extrabold text-stone-900 hover:text-amber-700"
                >
                  childly
                </Link>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  Parent Dashboard
                </span>
                <Link
                  href="/pricing"
                  className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 hover:bg-emerald-200"
                >
                  {parentUser?.planTier === "PRO" ? "Family Pro ✓" : "Free Beta"}
                </Link>
                {parentUser && (
                  <span className="hidden rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-semibold text-stone-600 sm:inline">
                    {parentUser.name} ({parentUser.email})
                    {parentUser.emailVerified ? " ✓" : ""}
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
                  : `${activeChannelsCount} active trusted channel(s)`}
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

      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-4 pb-16 pt-6">
        {parentUser && parentUser.emailVerified === false && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-amber-300 bg-amber-50 px-5 py-3.5 shadow-sm">
            <div className="flex items-start gap-2.5">
              <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div>
                <p className="text-xs font-bold text-amber-950">
                  Email not verified ({parentUser.email})
                </p>
                <p className="text-[11px] text-amber-800">
                  {settings?.emailDeliveryConfigured
                    ? "Verify your email so you can use self-serve Forgot Password recovery anytime."
                    : "Email delivery (RESEND_API_KEY) is not configured on this server yet."}
                </p>
              </div>
            </div>
            {settings?.emailDeliveryConfigured && (
              <form
                onSubmit={handleVerifyEmailInline}
                className="flex flex-wrap items-center gap-2"
              >
                <button
                  type="button"
                  disabled={sendingVerify}
                  onClick={handleSendEmailVerification}
                  className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                >
                  {sendingVerify ? "Sending..." : "Send 6-digit Code"}
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  pattern="\d{6}"
                  value={verifyCodeInput}
                  onChange={(e) =>
                    setVerifyCodeInput(
                      e.target.value.replace(/\D/g, "").slice(0, 6)
                    )
                  }
                  placeholder="123456"
                  className="w-24 rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-center text-xs font-bold tracking-widest text-stone-900"
                />
                <button
                  type="submit"
                  disabled={submittingVerify || verifyCodeInput.length !== 6}
                  className="rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {submittingVerify ? "Verifying..." : "Verify"}
                </button>
              </form>
            )}
          </div>
        )}

        {showOnboarding && settings && (
          <ParentOnboardingWizard
            initialLanguages={
              schedules[0]?.allowedLanguages ?? ["MARATHI", "HINDI", "ENGLISH"]
            }
            initialTrustedOnly={settings.trustedChannelsOnly}
            initialDailyMinutes={settings.dailyMinutesLimit ?? 0}
            channels={trustedChannels}
            defaultChannelsCount={defaultChannelsCount}
            onAddChannel={handleQuickAddChannelFromWizard}
            onSyncDefaults={handleSyncDefaultChannels}
            onComplete={handleCompleteOnboarding}
            onSkip={handleSkipOnboarding}
          />
        )}

        {/* Quick Controls Strip */}
        {settings && (
          <section className="mb-6 grid grid-cols-1 gap-3 rounded-3xl border border-amber-200 bg-white p-4 shadow-sm md:grid-cols-2 lg:grid-cols-4">
            {/* Per-Device Test Day Simulator */}
            <div className="min-w-0 rounded-2xl bg-amber-50/70 p-3.5">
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

            {/* YouTube Shorts Feed Mode */}
            <div className="min-w-0 rounded-2xl bg-emerald-50/70 p-3.5">
              <label className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-800">
                <span>YouTube Shorts Feed Mode</span>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  No Daily Cap
                </span>
              </label>
              <select
                value={
                  settings.trustedChannelsOnly
                    ? "TRUSTED_ONLY"
                    : settings.liveDiscoveryEnabled
                      ? "LIVE"
                      : "CATALOG"
                }
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "TRUSTED_ONLY") {
                    handleUpdateSettings({
                      trustedChannelsOnly: true,
                      liveDiscoveryEnabled: true,
                    });
                  } else if (val === "LIVE") {
                    handleUpdateSettings({
                      trustedChannelsOnly: false,
                      liveDiscoveryEnabled: true,
                    });
                  } else {
                    handleUpdateSettings({
                      trustedChannelsOnly: false,
                      liveDiscoveryEnabled: false,
                    });
                  }
                }}
                className="w-full rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 outline-none focus:border-emerald-500"
              >
                <option value="LIVE">
                  Trusted Channels + Theme-Filtered Shorts (Unlimited)
                </option>
                <option value="TRUSTED_ONLY">
                  Trusted Channels Only (Strict 100% Allowlist)
                </option>
                <option value="CATALOG">
                  Starter Catalog Only (No Live Search)
                </option>
              </select>
              <p className="mt-1 text-[11px] text-stone-500">
                {settings.trustedChannelsOnly
                  ? trustedChannels.length > 0
                    ? `Strict mode active: playing only from your ${trustedChannels.length} trusted channel(s).`
                    : "Add at least 1 trusted channel below to activate strict channel-only playback."
                  : "Plays Shorts from your trusted channels first, mixed with theme-filtered Shorts."}
              </p>
            </div>

            {/* Optional Daily Screen-Time Limit */}
            <div className="min-w-0 rounded-2xl bg-indigo-50/70 p-3.5">
              <label className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-stone-800">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-indigo-600" />
                  Daily Screen-Time Limit
                </span>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                  {(settings.dailyMinutesLimit ?? 0) > 0
                    ? `${settings.dailyMinutesLimit}m / day`
                    : "Unlimited"}
                </span>
              </label>
              <select
                value={settings.dailyMinutesLimit ?? 0}
                onChange={(e) =>
                  handleUpdateSettings({
                    dailyMinutesLimit: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-indigo-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 outline-none focus:border-indigo-500"
              >
                {SCREEN_TIME_PRESETS.map((mins) => (
                  <option key={mins} value={mins}>
                    {mins === 0 ? "Unlimited (Off)" : `${mins} minutes / day`}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-stone-500">
                Watched today:{" "}
                <strong className="text-stone-700">
                  {formatMinutesWatched(settings.dailySecondsWatched ?? 0)}
                </strong>
                {(settings.dailyMinutesLimit ?? 0) > 0
                  ? ` of ${settings.dailyMinutesLimit}m`
                  : " (no timer lock)"}
              </p>
            </div>

            {/* Update Parent PIN */}
            <div className="min-w-0 rounded-2xl bg-stone-50 p-3.5">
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
              key: "channels" as const,
              label: `Trusted Channels (${trustedChannels.length})`,
              icon: ShieldCheck,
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

        {/* TAB 1: TRUSTED YOUTUBE CHANNELS (ADMIN DEFAULTS + UP TO 5 CUSTOM) */}
        {activeTab === "channels" && (
          <div className="space-y-6">
            <div className="rounded-3xl border border-amber-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                    <Youtube className="h-5 w-5 text-red-600" />
                    Trusted YouTube Channels ({activeChannelsCount} active •{" "}
                    {customChannelsCount}/{maxTrustedChannels} custom added)
                  </h2>
                  <p className="mt-1 text-xs text-stone-600">
                    Includes Admin default channels (which you can freely edit,
                    pause, or remove) plus up to {maxTrustedChannels} custom
                    YouTube channels you add yourself via link (
                    <code className="rounded bg-stone-100 px-1 py-0.5 text-[11px]">
                      youtube.com/@DeepthiAcademy
                    </code>
                    ), handle, or Short URL.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {defaultChannelsCount > 0 && (
                    <button
                      type="button"
                      disabled={syncingDefaults}
                      onClick={handleSyncDefaultChannels}
                      className="inline-flex items-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${syncingDefaults ? "animate-spin" : ""}`}
                      />
                      {syncingDefaults
                        ? "Syncing..."
                        : `Load Admin Defaults (${defaultChannelsCount})`}
                    </button>
                  )}

                  {settings && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateSettings({
                          trustedChannelsOnly: !settings.trustedChannelsOnly,
                        })
                      }
                      className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition ${
                        settings.trustedChannelsOnly
                          ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                          : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-amber-50"
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {settings.trustedChannelsOnly
                        ? "Strict Mode: Trusted Channels Only (ON)"
                        : "Strict Mode: Trusted Channels Only (OFF)"}
                    </button>
                  )}
                </div>
              </div>

              <form
                onSubmit={handleAddChannel}
                className="flex flex-wrap items-center gap-2.5"
              >
                <input
                  type="text"
                  required
                  value={channelInput}
                  disabled={
                    addingChannel ||
                    customChannelsCount >= maxTrustedChannels
                  }
                  onChange={(e) => setChannelInput(e.target.value)}
                  placeholder={
                    customChannelsCount >= maxTrustedChannels
                      ? `Limit of ${maxTrustedChannels} custom channels reached — edit or remove a custom channel`
                      : "e.g. @DeepthiAcademy or https://www.youtube.com/@DeepthiAcademy or Short URL"
                  }
                  className="w-full min-w-0 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-500 disabled:opacity-60 sm:flex-1"
                />
                <button
                  type="submit"
                  disabled={
                    addingChannel ||
                    !channelInput.trim() ||
                    customChannelsCount >= maxTrustedChannels
                  }
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {addingChannel
                    ? "Verifying Channel..."
                    : `Add Custom Channel (${customChannelsCount}/${maxTrustedChannels})`}
                </button>
              </form>
            </div>

            {trustedChannels.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-amber-300 bg-white/80 p-8 text-center">
                <Youtube className="mx-auto mb-2.5 h-8 w-8 text-red-500" />
                <h3 className="text-sm font-bold text-stone-900">
                  No Trusted Channels Added Yet
                </h3>
                <p className="mx-auto mt-1 max-w-md text-xs text-stone-600">
                  Add up to {maxTrustedChannels} custom YouTube channels above
                  {defaultChannelsCount > 0
                    ? " or click Load Admin Defaults to import starter channels."
                    : ". Until then, Kids Mode filters Shorts using your weekly schedule & blocklist."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {trustedChannels.map((ch) => {
                  const isEditing = editingChannelId === ch.id;
                  const isPaused = ch.isActive === false;
                  return (
                    <div
                      key={ch.id}
                      className={`min-w-0 w-full overflow-hidden rounded-3xl border bg-white p-4 shadow-sm ${
                        isPaused
                          ? "border-stone-200 opacity-75"
                          : "border-stone-200"
                      }`}
                    >
                      {isEditing ? (
                        <form
                          onSubmit={handleSaveChannelEdit}
                          className="space-y-2.5"
                        >
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-stone-600">
                              Channel Display Name
                            </label>
                            <input
                              type="text"
                              required
                              value={editChannelTitle}
                              onChange={(e) =>
                                setEditChannelTitle(e.target.value)
                              }
                              className="w-full rounded-xl border border-amber-300 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-900"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-bold text-stone-600">
                              Replace Channel URL / @handle (optional)
                            </label>
                            <input
                              type="text"
                              value={editChannelInput}
                              onChange={(e) =>
                                setEditChannelInput(e.target.value)
                              }
                              placeholder="Leave blank to keep current channel link"
                              className="w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs text-stone-900"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="submit"
                              disabled={savingChannelEdit}
                              className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                            >
                              {savingChannelEdit ? "Saving..." : "Save"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingChannelId(null)}
                              className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  ch.isDefault
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-indigo-100 text-indigo-800"
                                }`}
                              >
                                {ch.isDefault ? "Admin Default" : "Custom"}
                              </span>
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isPaused
                                    ? "bg-stone-200 text-stone-600"
                                    : "bg-emerald-100 text-emerald-800"
                                }`}
                              >
                                {isPaused ? "Paused" : "Active"}
                              </span>
                            </div>

                            <div className="flex min-w-0 items-center gap-2">
                              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600">
                                <Youtube className="h-4 w-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <h3 className="truncate text-sm font-bold text-stone-900">
                                  {ch.channelTitle}
                                </h3>
                                <p className="truncate text-[11px] text-stone-500">
                                  {ch.handle ||
                                    ch.channelId ||
                                    "YouTube Channel"}
                                </p>
                              </div>
                            </div>
                            <a
                              href={ch.channelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 hover:underline"
                            >
                              <ExternalLink className="h-3 w-3" />
                              View channel on YouTube
                            </a>
                          </div>

                          <div className="flex shrink-0 flex-wrap gap-1.5 sm:flex-col">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingChannelId(ch.id);
                                setEditChannelTitle(ch.channelTitle);
                                setEditChannelInput("");
                              }}
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-amber-50"
                            >
                              <Pencil className="h-3 w-3" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleChannelActive(ch)}
                              className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-700 hover:bg-stone-50"
                            >
                              {isPaused ? "Activate" : "Pause"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteChannel(ch.id)}
                              aria-label={`Remove ${ch.channelTitle}`}
                              className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3 w-3" />
                              Remove
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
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
                        Platform
                      </p>
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-[11px] font-bold text-red-700">
                        <Youtube className="h-3.5 w-3.5" />
                        YouTube Shorts Only
                      </span>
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
                  Shorts Watched Today ({watchSummary.watchDate})
                </p>
                <p className="mt-1 text-2xl font-extrabold text-stone-900">
                  {watchSummary.clipsWatchedToday}
                </p>
              </div>
              <div className="rounded-3xl border border-emerald-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold text-stone-500">
                  Time Watched Today
                </p>
                <p className="mt-1 text-2xl font-extrabold text-emerald-700">
                  {(settings?.dailyMinutesLimit ?? 0) > 0
                    ? `${formatMinutesWatched(watchSummary.dailySecondsWatched ?? 0)} / ${settings?.dailyMinutesLimit}m`
                    : `${formatMinutesWatched(watchSummary.dailySecondsWatched ?? 0)} (Unlimited)`}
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
                Today&apos;s Played YouTube Shorts
              </h2>
              {watchSummary.todayLogs.length === 0 ? (
                <p className="text-xs text-stone-500">
                  No YouTube Shorts have been watched today yet.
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
      <SiteFooter />
    </div>
  );
}
