"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Ban,
  CheckCircle2,
  Copy,
  Database,
  Eye,
  EyeOff,
  Film,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Users,
  Youtube,
  Pencil,
  ExternalLink,
} from "lucide-react";
import { DAY_LABELS, DAYS_OF_WEEK } from "@/lib/constants";
import { ChildlyLogo } from "./ChildlyLogo";

interface ParentRow {
  id: string;
  name: string;
  email: string;
  pinCode: string;
  liveDiscoveryEnabled: boolean;
  createdAt: string;
  updatedAt: string;
  _count: {
    schedules: number;
    videos: number;
    blockRules: number;
    watchLogs: number;
  };
}

interface GlobalSettings {
  id: number;
  pinCode: string;
  dailyClipLimit: number;
  liveDiscoveryEnabled: boolean;
  testDayOverride: string | null;
}

interface GlobalBlockRule {
  id: string;
  ruleType: string;
  value: string;
  reason: string | null;
  isActive: boolean;
  createdAt: string;
}

interface GlobalVideo {
  id: string;
  platform: string;
  externalId: string;
  title: string;
  creatorName: string;
  theme: string;
  language: string;
  approvalStatus: string;
}

interface GlobalTrustedChannel {
  id: string;
  channelId: string | null;
  handle: string | null;
  channelTitle: string;
  channelUrl: string;
  isActive: boolean;
  createdAt: string;
}

interface LivePoolRow {
  id: string;
  cacheKey: string;
  itemCount: number;
  updatedAt: string;
}

interface WatchLogRow {
  id: string;
  externalId: string | null;
  platform: string;
  title: string;
  creatorName: string;
  theme: string;
  dayOfWeek: string;
  watchDate: string;
  watchedAt: string;
  parent: { name: string; email: string } | null;
}

interface LiveViewerRow {
  id: string;
  sessionKey: string;
  isLoggedIn: boolean;
  currentDay: string;
  currentTitle: string;
  userAgent: string;
  firstSeenAt: string;
  lastSeenAt: string;
  parent: { name: string; email: string } | null;
}

interface AdminOverviewData {
  stats: {
    totalParents: number;
    liveWatchingNow: number;
    liveLoggedIn: number;
    liveGuests: number;
    totalUniqueViewers: number;
    totalGuestViewers: number;
    totalLoggedInViewers: number;
    activeTodayViewers: number;
    totalVideos: number;
    approvedVideos: number;
    pendingVideos: number;
    blockedVideos: number;
    totalBlockRules: number;
    totalWatchLogs: number;
    totalWatchLogsToday: number;
    livePoolEntries: number;
  };
  parents: ParentRow[];
  liveSessions: LiveViewerRow[];
  globalSettings: GlobalSettings | null;
  globalBlockRules: GlobalBlockRule[];
  globalVideos: GlobalVideo[];
  globalTrustedChannels: GlobalTrustedChannel[];
  livePools: LivePoolRow[];
  recentWatchLogs: WatchLogRow[];
}

export function AdminDashboardView() {
  const [authChecking, setAuthChecking] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);

  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<
    "live" | "parents" | "controls" | "activity"
  >("live");
  const [autoRefreshLive, setAutoRefreshLive] = useState(true);
  const [parentQuery, setParentQuery] = useState("");
  const [editingParentId, setEditingParentId] = useState<string | null>(null);
  const [newParentPassword, setNewParentPassword] = useState("");
  const [newParentPin, setNewParentPin] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Global Blocklist form
  const [ruleType, setRuleType] = useState<"KEYWORD" | "CREATOR" | "VIDEO_ID">(
    "KEYWORD"
  );
  const [ruleValue, setRuleValue] = useState("");
  const [ruleReason, setRuleReason] = useState("");

  // Global guest settings form
  const [guestPinDraft, setGuestPinDraft] = useState("1234");

  // Default trusted channels form
  const [defaultChannelInput, setDefaultChannelInput] = useState("");
  const [addingDefaultChannel, setAddingDefaultChannel] = useState(false);
  const [editingDefaultId, setEditingDefaultId] = useState<string | null>(null);
  const [editingDefaultTitle, setEditingDefaultTitle] = useState("");

  const flashBanner = (kind: "ok" | "err", text: string) => {
    setStatusBanner({ kind, text });
    setTimeout(() => setStatusBanner(null), 4000);
  };

  const fetchOverview = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!res.ok) {
        flashBanner("err", "Failed to load admin overview.");
        return;
      }
      const payload: AdminOverviewData = await res.json();
      setData(payload);
      if (payload.globalSettings?.pinCode) {
        setGuestPinDraft(payload.globalSettings.pinCode);
      }
    } catch {
      flashBanner("err", "Network error loading admin data.");
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/auth", { cache: "no-store" });
        const json = await res.json();
        if (!active) return;
        setConfigured(Boolean(json.configured));
        setAuthenticated(Boolean(json.authenticated));
        if (json.authenticated) {
          await fetchOverview();
        }
      } catch {
        // Ignore
      } finally {
        if (active) setAuthChecking(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fetchOverview]);

  useEffect(() => {
    if (!authenticated || !autoRefreshLive) return;
    const timer = setInterval(() => {
      fetchOverview();
    }, 15000);
    return () => clearInterval(timer);
  }, [authenticated, autoRefreshLive, fetchOverview]);

  async function handleAdminLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setLoginBusy(true);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || "Login failed.");
        return;
      }
      setPasswordInput("");
      setAuthenticated(true);
      await fetchOverview();
    } catch {
      setAuthError("Could not reach server.");
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleAdminLogout() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setAuthenticated(false);
    setData(null);
  }

  async function handleUpdateParent(
    parentId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    try {
      const res = await fetch(`/api/admin/parents/${parentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        flashBanner("err", json.error || "Update failed.");
        return;
      }
      flashBanner("ok", successMsg);
      setEditingParentId(null);
      setNewParentPassword("");
      setNewParentPin("");
      await fetchOverview();
    } catch {
      flashBanner("err", "Failed to update parent.");
    }
  }

  async function handleDeleteParent(parent: ParentRow) {
    if (
      !window.confirm(
        `Delete parent account "${parent.email}" and all their schedules, videos, rules, and watch logs?`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/parents/${parent.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        flashBanner("err", "Could not delete parent account.");
        return;
      }
      flashBanner("ok", `Deleted ${parent.email}.`);
      await fetchOverview();
    } catch {
      flashBanner("err", "Delete failed.");
    }
  }

  async function runControlAction(
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    try {
      const res = await fetch("/api/admin/controls", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        flashBanner("err", json.error || "Action failed.");
        return;
      }
      flashBanner("ok", successMsg);
      await fetchOverview();
    } catch {
      flashBanner("err", "Failed to apply control change.");
    }
  }

  const filteredParents = useMemo(() => {
    const list = data?.parents ?? [];
    const q = parentQuery.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (p) =>
        p.email.toLowerCase().includes(q) || p.name.toLowerCase().includes(q)
    );
  }, [data?.parents, parentQuery]);

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FFFBF2] text-stone-600">
        <RefreshCw className="mr-2 h-5 w-5 animate-spin text-amber-500" />
        <span className="text-sm font-semibold">Checking Admin access...</span>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-stone-100 px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border border-amber-200 bg-white p-7 shadow-xl">
          <div className="mb-5 flex items-center justify-between">
            <ChildlyLogo size="md" />
            <span className="inline-flex items-center gap-1 rounded-full bg-stone-900 px-3 py-1 text-[11px] font-bold text-white">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
              Admin Panel
            </span>
          </div>

          {!configured ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950">
              <p className="flex items-center gap-1.5 font-bold text-amber-900">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                Admin Passcode Not Configured Yet
              </p>
              <p className="mt-2">
                Add <code className="font-mono font-bold">CHILDLY_ADMIN_PASSWORD</code>{" "}
                (at least 6 characters) in your Vercel Project Settings →
                Environment Variables (and <code className="font-mono">.env</code>{" "}
                locally), then redeploy to unlock the Admin Panel.
              </p>
            </div>
          ) : (
            <form onSubmit={handleAdminLogin} className="space-y-4">
              <div>
                <h1 className="text-lg font-extrabold text-stone-900">
                  Owner Admin Sign In
                </h1>
                <p className="mt-1 text-xs text-stone-500">
                  Manage registered parent login IDs, PINs, global blocklists,
                  and live Shorts caches.
                </p>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-stone-700">
                  Admin Passcode
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter CHILDLY_ADMIN_PASSWORD"
                    required
                    className="w-full rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 pr-11 text-sm text-stone-900 outline-none focus:border-amber-400 focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              {authError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-stone-900 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-stone-800 disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4 text-amber-400" />
                {loginBusy ? "Verifying..." : "Open Admin Console"}
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-stone-100 pt-4 text-center">
            <Link
              href="/"
              className="text-xs font-semibold text-stone-500 hover:text-amber-700"
            >
              ← Back to childly Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFFBF2] text-stone-900">
      {/* Admin Header */}
      <header className="sticky top-0 z-30 border-b border-amber-200/80 bg-[#FFFBF2]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <ChildlyLogo size="sm" />
            <span className="rounded-full bg-stone-900 px-2.5 py-1 text-[11px] font-bold text-amber-300">
              Admin Console
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefreshLive((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold shadow-sm transition ${
                autoRefreshLive
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-stone-200 bg-white text-stone-600"
              }`}
              title="Auto-refresh live viewer counts every 15s"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  autoRefreshLive
                    ? "animate-pulse bg-emerald-500"
                    : "bg-stone-400"
                }`}
              />
              Live 15s
            </button>
            <button
              type="button"
              onClick={fetchOverview}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-700 shadow-sm hover:bg-amber-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <Link
              href="/watch"
              className="rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Kids Mode
            </Link>
            <button
              type="button"
              onClick={handleAdminLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-bold text-stone-600 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        {statusBanner && (
          <div
            className={`rounded-2xl border px-4 py-3 text-xs font-bold shadow-sm ${
              statusBanner.kind === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-red-200 bg-red-50 text-red-800"
            }`}
          >
            {statusBanner.text}
          </div>
        )}

        {/* Stats Grid */}
        <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50/70 p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Watching Now
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-950">
              {data?.stats.liveWatchingNow ?? 0}
            </p>
            <p className="mt-0.5 text-[11px] font-semibold text-emerald-800">
              {data?.stats.liveLoggedIn ?? 0} logged in •{" "}
              {data?.stats.liveGuests ?? 0} guest
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              <Users className="h-3.5 w-3.5 text-amber-600" />
              Total Viewers
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-stone-900">
              {data?.stats.totalUniqueViewers ?? 0}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-stone-500">
              {data?.stats.activeTodayViewers ?? 0} in 24h •{" "}
              {data?.stats.totalGuestViewers ?? 0} guest
            </p>
          </div>

          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              <Users className="h-3.5 w-3.5 text-amber-600" />
              Parents
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-stone-900">
              {data?.stats.totalParents ?? 0}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-stone-500">
              Registered accounts
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              <Film className="h-3.5 w-3.5 text-emerald-600" />
              Approved Videos
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-stone-900">
              {data?.stats.approvedVideos ?? 0}
              <span className="ml-1 text-xs font-semibold text-stone-400">
                / {data?.stats.totalVideos ?? 0}
              </span>
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              <Ban className="h-3.5 w-3.5 text-red-600" />
              Active Rules
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-stone-900">
              {data?.stats.totalBlockRules ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-white p-4 shadow-sm">
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-stone-500">
              <Database className="h-3.5 w-3.5 text-amber-600" />
              Live Pools
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-stone-900">
              {data?.stats.livePoolEntries ?? 0}
            </p>
            <p className="mt-0.5 text-[11px] font-medium text-stone-500">
              {data?.stats.totalWatchLogsToday ?? 0} logs today
            </p>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("live")}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === "live"
                ? "bg-stone-900 text-white shadow-sm"
                : "border border-stone-200 bg-white text-stone-700 hover:bg-amber-50"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            Live Watching ({data?.stats.liveWatchingNow ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("parents")}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === "parents"
                ? "bg-stone-900 text-white shadow-sm"
                : "border border-stone-200 bg-white text-stone-700 hover:bg-amber-50"
            }`}
          >
            <Users className="h-4 w-4" />
            Parents &amp; Login IDs ({data?.parents.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("controls")}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === "controls"
                ? "bg-stone-900 text-white shadow-sm"
                : "border border-stone-200 bg-white text-stone-700 hover:bg-amber-50"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            App Controls &amp; Cache
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("activity")}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition ${
              activeTab === "activity"
                ? "bg-stone-900 text-white shadow-sm"
                : "border border-stone-200 bg-white text-stone-700 hover:bg-amber-50"
            }`}
          >
            <Activity className="h-4 w-4" />
            Global Videos &amp; Watch Logs
          </button>
        </div>

        {/* TAB 0: LIVE VIEWERS RIGHT NOW */}
        {activeTab === "live" && (
          <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-stone-900">
                  Live Viewers Watching Right Now
                </h2>
                <p className="text-xs text-stone-500">
                  Real-time count of active Kids Mode viewers (within the last
                  90 seconds), including both logged-in parents and guests.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                  {data?.stats.liveLoggedIn ?? 0} Logged In
                </span>
                <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-900">
                  {data?.stats.liveGuests ?? 0} Guest (Not Logged In)
                </span>
                <span className="rounded-full bg-stone-100 px-3 py-1 text-stone-700">
                  {data?.stats.totalUniqueViewers ?? 0} Total Unique Ever
                </span>
              </div>
            </div>

            {(data?.liveSessions.length ?? 0) === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
                Nobody is actively watching Kids Mode (`/watch`) in the last 90
                seconds. Open `/watch` on a phone or browser tab to see live
                viewers appear here automatically.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data?.liveSessions.map((viewer) => {
                  const secAgo = Math.max(
                    0,
                    Math.round(
                      (Date.now() - new Date(viewer.lastSeenAt).getTime()) /
                        1000
                    )
                  );
                  return (
                    <div
                      key={viewer.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              viewer.isLoggedIn
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-900"
                            }`}
                          >
                            {viewer.isLoggedIn
                              ? `Logged In: ${viewer.parent?.email ?? "Parent"}`
                              : "Guest (Not Logged In)"}
                          </span>
                          <span className="rounded-full bg-stone-200/80 px-2 py-0.5 text-[10px] font-bold text-stone-700">
                            {viewer.userAgent || "Web"}
                          </span>
                          {viewer.currentDay && (
                            <span className="text-[11px] font-semibold text-stone-500">
                              {viewer.currentDay}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs font-semibold text-stone-800">
                          Watching:{" "}
                          {viewer.currentTitle || "Kids Mode Feed (/watch)"}
                        </p>
                      </div>

                      <div className="text-right text-[11px] text-stone-500">
                        <p className="font-bold text-emerald-700">
                          Active • {secAgo}s ago
                        </p>
                        <p className="font-mono text-[10px]">
                          ID: {viewer.sessionKey.slice(0, 12)}…
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 1: PARENTS DIRECTORY */}
        {activeTab === "parents" && (
          <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-stone-900">
                  Registered Parent Login IDs
                </h2>
                <p className="text-xs text-stone-500">
                  View every parent account, toggle live Shorts discovery, reset
                  PIN/password, or remove accounts.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  value={parentQuery}
                  onChange={(e) => setParentQuery(e.target.value)}
                  placeholder="Search by email or name..."
                  className="w-full rounded-2xl border border-stone-200 bg-stone-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-amber-400 focus:bg-white"
                />
              </div>
            </div>

            {filteredParents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
                No parent accounts match your search yet.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredParents.map((parent) => {
                  const isEditing = editingParentId === parent.id;
                  return (
                    <div
                      key={parent.id}
                      className="rounded-2xl border border-stone-200 bg-stone-50/60 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-sm font-bold text-stone-900">
                              {parent.email}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(parent.email);
                                setCopiedId(parent.id);
                                setTimeout(() => setCopiedId(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-stone-600 hover:bg-amber-50"
                            >
                              <Copy className="h-3 w-3" />
                              {copiedId === parent.id ? "Copied" : "Copy ID"}
                            </button>
                            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                              PIN: {parent.pinCode}
                            </span>
                          </div>
                          <p className="text-xs text-stone-600">
                            <strong className="text-stone-800">
                              {parent.name}
                            </strong>{" "}
                            • Joined{" "}
                            {new Date(parent.createdAt).toLocaleDateString()} •{" "}
                            {parent._count.videos} videos •{" "}
                            {parent._count.blockRules} rules •{" "}
                            {parent._count.watchLogs} watch logs
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateParent(
                                parent.id,
                                {
                                  liveDiscoveryEnabled:
                                    !parent.liveDiscoveryEnabled,
                                },
                                `${parent.email} live discovery ${
                                  !parent.liveDiscoveryEnabled
                                    ? "enabled"
                                    : "paused"
                                }.`
                              )
                            }
                            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                              parent.liveDiscoveryEnabled
                                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                : "bg-stone-200 text-stone-700 hover:bg-stone-300"
                            }`}
                          >
                            Live Shorts:{" "}
                            {parent.liveDiscoveryEnabled ? "ON" : "OFF"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingParentId(isEditing ? null : parent.id);
                              setNewParentPin(parent.pinCode);
                              setNewParentPassword("");
                            }}
                            className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-stone-700 hover:bg-amber-50"
                          >
                            {isEditing ? "Close" : "Manage / Reset"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteParent(parent)}
                            className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                            title="Delete parent account"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 grid gap-3 border-t border-stone-200 pt-3 sm:grid-cols-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={newParentPin}
                              onChange={(e) => setNewParentPin(e.target.value)}
                              placeholder="New 4-6 digit PIN"
                              className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-400"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateParent(
                                  parent.id,
                                  { pinCode: newParentPin },
                                  `Updated PIN for ${parent.email}.`
                                )
                              }
                              className="rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-white hover:bg-amber-600"
                            >
                              Save PIN
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={newParentPassword}
                              onChange={(e) =>
                                setNewParentPassword(e.target.value)
                              }
                              placeholder="New temporary password (min 6 chars)"
                              className="flex-1 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs outline-none focus:border-amber-400"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateParent(
                                  parent.id,
                                  { newPassword: newParentPassword },
                                  `Reset password for ${parent.email}.`
                                )
                              }
                              className="rounded-xl bg-stone-900 px-3 py-2 text-xs font-bold text-white hover:bg-stone-800"
                            >
                              Reset Password
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: APP CONTROLS & LIVE CACHE */}
        {activeTab === "controls" && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Global Guest Controls */}
            <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
              <h2 className="text-base font-extrabold text-stone-900">
                Global Guest Mode Controls
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Controls the public guest feed when no parent account is signed
                in.
              </p>

              <div className="mt-4 space-y-4">
                <div className="flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
                  <div>
                    <p className="text-xs font-bold text-stone-900">
                      Guest Live YouTube Discovery
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Stream real-time theme Shorts for unauthenticated visitors
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runControlAction(
                        {
                          action: "UPDATE_GLOBAL_SETTINGS",
                          liveDiscoveryEnabled:
                            !(data?.globalSettings?.liveDiscoveryEnabled ?? true),
                        },
                        "Updated global live discovery setting."
                      )
                    }
                    className={`rounded-xl px-4 py-2 text-xs font-bold ${
                      data?.globalSettings?.liveDiscoveryEnabled ?? true
                        ? "bg-emerald-600 text-white"
                        : "bg-stone-300 text-stone-800"
                    }`}
                  >
                    {data?.globalSettings?.liveDiscoveryEnabled ?? true
                      ? "Enabled"
                      : "Disabled"}
                  </button>
                </div>

                <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
                  <p className="text-xs font-bold text-stone-900">
                    Global Test-Day Override
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        runControlAction(
                          {
                            action: "UPDATE_GLOBAL_SETTINGS",
                            testDayOverride: null,
                          },
                          "Reset global day to Live Weekday."
                        )
                      }
                      className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                        !data?.globalSettings?.testDayOverride
                          ? "bg-stone-900 text-white"
                          : "border border-stone-200 bg-white text-stone-700"
                      }`}
                    >
                      Live Day
                    </button>
                    {DAYS_OF_WEEK.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          runControlAction(
                            {
                              action: "UPDATE_GLOBAL_SETTINGS",
                              testDayOverride: d,
                            },
                            `Set global override to ${DAY_LABELS[d]}.`
                          )
                        }
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-bold ${
                          data?.globalSettings?.testDayOverride === d
                            ? "bg-amber-500 text-white"
                            : "border border-stone-200 bg-white text-stone-700"
                        }`}
                      >
                        {DAY_LABELS[d].slice(0, 3)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
                  <span className="text-xs font-bold text-stone-700">
                    Default Guest PIN:
                  </span>
                  <input
                    type="text"
                    value={guestPinDraft}
                    onChange={(e) => setGuestPinDraft(e.target.value)}
                    className="w-24 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      runControlAction(
                        {
                          action: "UPDATE_GLOBAL_SETTINGS",
                          pinCode: guestPinDraft,
                        },
                        "Updated default guest PIN."
                      )
                    }
                    className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-600"
                  >
                    Save PIN
                  </button>
                </div>
              </div>
            </section>

            {/* Live Discovery Cache Manager */}
            <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-stone-900">
                    Live YouTube Discovery Cache
                  </h2>
                  <p className="text-xs text-stone-500">
                    Flush cached theme pools to immediately pull fresh Shorts.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runControlAction(
                      { action: "FLUSH_LIVE_POOL" },
                      "Flushed all Live Discovery caches."
                    )
                  }
                  className="rounded-xl bg-red-600 px-3 py-2 text-xs font-bold text-white hover:bg-red-700"
                >
                  Flush All Caches
                </button>
              </div>

              {(data?.livePools.length ?? 0) === 0 ? (
                <p className="rounded-2xl border border-dashed border-stone-200 p-6 text-center text-xs text-stone-500">
                  No cached pools right now. Next Kids Mode visit fetches fresh
                  Shorts.
                </p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                  {data?.livePools.map((pool) => (
                    <div
                      key={pool.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-mono text-xs font-bold text-stone-800">
                          {pool.cacheKey}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          {pool.itemCount} clips • Updated{" "}
                          {new Date(pool.updatedAt).toLocaleString()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runControlAction(
                            {
                              action: "FLUSH_LIVE_POOL",
                              cacheKey: pool.cacheKey,
                            },
                            `Flushed ${pool.cacheKey}.`
                          )
                        }
                        className="shrink-0 rounded-xl border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50"
                      >
                        Clear
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Global Default Trusted YouTube Channels */}
            <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm lg:col-span-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-stone-900">
                    <Youtube className="h-4 w-4 text-red-600" />
                    Default Trusted YouTube Channels (
                    {data?.globalTrustedChannels?.length ?? 0})
                  </h2>
                  <p className="mt-1 text-xs text-stone-500">
                    Default channels appear in Guest Demo mode and are seeded to
                    new &amp; existing parents (parents can edit, pause, or
                    remove them and still add up to 5 custom channels).
                  </p>
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!defaultChannelInput.trim() || addingDefaultChannel) return;
                  setAddingDefaultChannel(true);
                  try {
                    await runControlAction(
                      {
                        action: "ADD_DEFAULT_CHANNEL",
                        channelInput: defaultChannelInput.trim(),
                      },
                      "Added default YouTube channel & synced to parents."
                    );
                    setDefaultChannelInput("");
                  } finally {
                    setAddingDefaultChannel(false);
                  }
                }}
                className="mt-4 flex flex-wrap gap-2"
              >
                <input
                  type="text"
                  value={defaultChannelInput}
                  disabled={addingDefaultChannel}
                  onChange={(e) => setDefaultChannelInput(e.target.value)}
                  placeholder="Paste YouTube channel URL, @handle, or Short link (e.g. @DeepthiAcademy)"
                  required
                  className="w-full min-w-0 rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs outline-none focus:border-amber-400 focus:bg-white disabled:opacity-60 sm:flex-1"
                />
                <button
                  type="submit"
                  disabled={addingDefaultChannel || !defaultChannelInput.trim()}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-xs font-bold text-white hover:bg-amber-600 disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {addingDefaultChannel
                    ? "Verifying..."
                    : "Add Default Channel"}
                </button>
              </form>

              {(data?.globalTrustedChannels?.length ?? 0) === 0 ? (
                <p className="mt-3 text-xs text-stone-500">
                  No default trusted channels configured yet.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {data?.globalTrustedChannels.map((ch) => (
                    <div
                      key={ch.id}
                      className="min-w-0 w-full overflow-hidden rounded-2xl border border-stone-200 bg-stone-50 p-3"
                    >
                      {editingDefaultId === ch.id ? (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            await runControlAction(
                              {
                                action: "EDIT_DEFAULT_CHANNEL",
                                id: ch.id,
                                channelTitle: editingDefaultTitle,
                              },
                              "Updated default channel title."
                            );
                            setEditingDefaultId(null);
                          }}
                          className="space-y-2"
                        >
                          <input
                            type="text"
                            required
                            value={editingDefaultTitle}
                            onChange={(e) =>
                              setEditingDefaultTitle(e.target.value)
                            }
                            className="w-full rounded-xl border border-amber-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="submit"
                              className="rounded-lg bg-stone-900 px-2.5 py-1 text-[10px] font-bold text-white"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingDefaultId(null)}
                              className="rounded-lg bg-stone-200 px-2.5 py-1 text-[10px] font-bold text-stone-700"
                            >
                              Cancel
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-stone-900">
                              {ch.channelTitle}
                            </p>
                            <p className="truncate text-[10px] text-stone-500">
                              {ch.handle || ch.channelId || "YouTube"}
                            </p>
                            <a
                              href={ch.channelUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 hover:underline"
                            >
                              <ExternalLink className="h-2.5 w-2.5" />
                              Open
                            </a>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDefaultId(ch.id);
                                setEditingDefaultTitle(ch.channelTitle);
                              }}
                              title="Edit title"
                              className="rounded-lg p-1 text-stone-500 hover:bg-stone-200 hover:text-stone-900"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runControlAction(
                                  {
                                    action: "TOGGLE_DEFAULT_CHANNEL",
                                    id: ch.id,
                                    isActive: !ch.isActive,
                                  },
                                  "Updated default channel status."
                                )
                              }
                              className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                                ch.isActive
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-stone-200 text-stone-600"
                              }`}
                            >
                              {ch.isActive ? "Active" : "Paused"}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                runControlAction(
                                  {
                                    action: "DELETE_DEFAULT_CHANNEL",
                                    id: ch.id,
                                  },
                                  "Removed default channel."
                                )
                              }
                              className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Global Blocklist Rules */}
            <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm lg:col-span-2">
              <h2 className="text-base font-extrabold text-stone-900">
                Global Blocklist Shield (Guest Demo Feed)
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Add keywords, creators, or YouTube Short URLs to block across
                the default public catalog.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runControlAction(
                    {
                      action: "ADD_GLOBAL_BLOCK_RULE",
                      ruleType,
                      value: ruleValue,
                      reason: ruleReason || "Blocked by app admin",
                    },
                    "Added global blocklist rule."
                  );
                  setRuleValue("");
                  setRuleReason("");
                }}
                className="mt-4 flex flex-wrap gap-2"
              >
                <select
                  value={ruleType}
                  onChange={(e) =>
                    setRuleType(
                      e.target.value as "KEYWORD" | "CREATOR" | "VIDEO_ID"
                    )
                  }
                  className="rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold outline-none focus:border-amber-400"
                >
                  <option value="KEYWORD">Keyword</option>
                  <option value="CREATOR">Creator</option>
                  <option value="VIDEO_ID">Video ID / URL</option>
                </select>
                <input
                  type="text"
                  value={ruleValue}
                  onChange={(e) => setRuleValue(e.target.value)}
                  placeholder="Enter keyword, creator name, or Shorts URL"
                  required
                  className="min-w-[220px] flex-1 rounded-2xl border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs outline-none focus:border-amber-400 focus:bg-white"
                />
                <input
                  type="text"
                  value={ruleReason}
                  onChange={(e) => setRuleReason(e.target.value)}
                  placeholder="Optional reason"
                  className="w-44 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs outline-none focus:border-amber-400 focus:bg-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-stone-900 px-4 py-2 text-xs font-bold text-white hover:bg-stone-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Block Globally
                </button>
              </form>

              <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data?.globalBlockRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[10px] font-extrabold uppercase text-amber-700">
                        {rule.ruleType}
                      </span>
                      <p className="truncate text-xs font-bold text-stone-900">
                        {rule.value}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          runControlAction(
                            {
                              action: "TOGGLE_GLOBAL_BLOCK_RULE",
                              id: rule.id,
                              isActive: !rule.isActive,
                            },
                            "Updated rule status."
                          )
                        }
                        className={`rounded-lg px-2 py-1 text-[10px] font-bold ${
                          rule.isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        {rule.isActive ? "Active" : "Paused"}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runControlAction(
                            {
                              action: "DELETE_GLOBAL_BLOCK_RULE",
                              id: rule.id,
                            },
                            "Deleted global rule."
                          )
                        }
                        className="rounded-lg p-1 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 3: GLOBAL VIDEOS & RECENT LOGS */}
        {activeTab === "activity" && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Global Curated Videos */}
            <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
              <h2 className="text-base font-extrabold text-stone-900">
                Global Starter Catalog ({data?.globalVideos.length ?? 0})
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Approve, block, or remove YouTube Shorts from the default guest
                catalog.
              </p>

              <div className="mt-4 max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
                {data?.globalVideos.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-stone-900">
                        {v.title}
                      </p>
                      <p className="truncate text-[11px] text-stone-500">
                        {v.creatorName} • {v.language} • {v.theme}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          runControlAction(
                            {
                              action: "UPDATE_GLOBAL_VIDEO_STATUS",
                              id: v.id,
                              approvalStatus:
                                v.approvalStatus === "APPROVED"
                                  ? "BLOCKED"
                                  : "APPROVED",
                            },
                            `Marked "${v.title}" as ${
                              v.approvalStatus === "APPROVED"
                                ? "BLOCKED"
                                : "APPROVED"
                            }.`
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                          v.approvalStatus === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {v.approvalStatus}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runControlAction(
                            { action: "DELETE_GLOBAL_VIDEO", id: v.id },
                            "Deleted global video."
                          )
                        }
                        className="rounded-xl p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Recent Watch Logs */}
            <section className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
              <h2 className="text-base font-extrabold text-stone-900">
                Recent App Watch Logs
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Latest playback activity with 1-click global blocking.
              </p>

              {(data?.recentWatchLogs.length ?? 0) === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
                  No watch logs recorded yet.
                </p>
              ) : (
                <div className="mt-4 max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
                  {data?.recentWatchLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-stone-50 p-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-stone-900">
                          {log.title || log.externalId}
                        </p>
                        <p className="truncate text-[11px] text-stone-500">
                          {log.parent?.email ?? "Guest Mode"} •{" "}
                          {log.creatorName} • {log.watchDate}
                        </p>
                      </div>
                      {log.externalId && (
                        <button
                          type="button"
                          onClick={() =>
                            runControlAction(
                              {
                                action: "ADD_GLOBAL_BLOCK_RULE",
                                ruleType: "VIDEO_ID",
                                value: log.externalId,
                                reason: `Blocked from admin log (${log.title})`,
                              },
                              `Globally blocked ${log.externalId}.`
                            )
                          }
                          className="shrink-0 rounded-xl border border-red-200 bg-white px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-50"
                        >
                          Block Clip
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
