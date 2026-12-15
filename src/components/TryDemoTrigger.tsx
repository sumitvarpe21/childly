"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Globe,
  Play,
  ShieldCheck,
  Sparkles,
  Tv,
  User,
  X,
} from "lucide-react";
import { ChildlyLogo } from "./ChildlyLogo";

interface TryDemoTriggerProps {
  defaultChannelTitles?: string[];
  className?: string;
}

const AGE_GROUPS = ["4–6 yrs", "7–9 yrs", "10–12 yrs", "13+ yrs"] as const;

const LANGUAGES = [
  { key: "MARATHI", label: "Marathi" },
  { key: "HINDI", label: "Hindi" },
  { key: "ENGLISH", label: "English" },
] as const;

const TIME_LIMITS = [
  { value: 0, label: "Unlimited" },
  { value: 20, label: "20 min/day" },
  { value: 30, label: "30 min/day" },
  { value: 45, label: "45 min/day" },
  { value: 60, label: "60 min/day" },
] as const;

export const DEMO_PROFILE_STORAGE_KEY = "childly_demo_profile";

export interface StoredDemoProfile {
  parentName: string;
  email: string;
  childAgeGroup: string;
  allowedLanguages: string[];
  trustedChannelsOnly: boolean;
  dailyMinutesLimit: number;
  savedAt: string;
}

export function TryDemoTrigger({
  defaultChannelTitles = [],
  className,
}: TryDemoTriggerProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);

  const [parentName, setParentName] = useState("");
  const [email, setEmail] = useState("");
  const [childAgeGroup, setChildAgeGroup] = useState<string>("7–9 yrs");
  const [allowedLanguages, setAllowedLanguages] = useState<string[]>([
    "MARATHI",
    "HINDI",
    "ENGLISH",
  ]);
  const [trustedChannelsOnly, setTrustedChannelsOnly] = useState(false);
  const [dailyMinutesLimit, setDailyMinutesLimit] = useState<number>(30);

  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleStartClick() {
    setError("");
    setChecking(true);
    try {
      const res = await fetch("/api/auth/verify-pin", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data?.authenticated) {
          router.push("/watch");
          return;
        }
      }
    } catch {
      // Fall through to local demo check
    } finally {
      setChecking(false);
    }

    try {
      const raw = window.localStorage.getItem(DEMO_PROFILE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredDemoProfile>;
        if (parsed?.parentName && parsed.parentName.trim().length >= 2) {
          router.push("/watch");
          return;
        }
      }
    } catch {
      // Ignore malformed localStorage
    }

    setStep(1);
    setOpen(true);
  }

  function handleNextStep(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (parentName.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    const trimmedEmail = email.trim();
    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address or leave it blank.");
      return;
    }
    setStep(2);
  }

  function toggleLanguage(lang: string) {
    setAllowedLanguages((prev) => {
      if (prev.includes(lang)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== lang);
      }
      return [...prev, lang];
    });
  }

  async function handleFinishSetup() {
    setError("");
    setSubmitting(true);
    try {
      const payload = {
        parentName: parentName.trim(),
        email: email.trim().toLowerCase(),
        childAgeGroup,
        allowedLanguages,
        trustedChannelsOnly,
        dailyMinutesLimit,
      };
      const res = await fetch("/api/demo-setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not save demo setup. Please try again.");
        setSubmitting(false);
        return;
      }

      const toStore: StoredDemoProfile = {
        parentName: payload.parentName,
        email: payload.email,
        childAgeGroup: payload.childAgeGroup,
        allowedLanguages: data?.prefs?.allowedLanguages ?? payload.allowedLanguages,
        trustedChannelsOnly:
          data?.prefs?.trustedChannelsOnly ?? payload.trustedChannelsOnly,
        dailyMinutesLimit:
          data?.prefs?.dailyMinutesLimit ?? payload.dailyMinutesLimit,
        savedAt: new Date().toISOString(),
      };
      try {
        window.localStorage.setItem(
          DEMO_PROFILE_STORAGE_KEY,
          JSON.stringify(toStore)
        );
      } catch {
        // Ignore storage quota errors
      }

      setOpen(false);
      router.push("/watch");
    } catch {
      setError("Network error saving your setup. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={handleStartClick}
        disabled={checking}
        className={
          className ||
          "inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:from-amber-600 hover:to-orange-600 disabled:opacity-70"
        }
      >
        <Play className="h-4 w-4 fill-white" />
        {checking ? "Opening Kids Feed..." : "Try Demo Kids Feed"}
        <ArrowRight className="h-4 w-4" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-onboarding-title"
        >
          <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-amber-200 bg-[#FFFBF2] p-5 text-left shadow-2xl sm:p-6">
            {/* Top Bar */}
            <div className="flex items-center justify-between border-b border-amber-200/70 pb-3.5">
              <div className="flex items-center gap-2.5">
                <ChildlyLogo size="sm" interactive={false} />
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                  Step {step} of 2 · 60s Setup
                </span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close setup modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-500 hover:bg-stone-50 hover:text-stone-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {step === 1 ? (
              <form onSubmit={handleNextStep} className="mt-4 space-y-4">
                <div>
                  <h2
                    id="demo-onboarding-title"
                    className="text-xl font-extrabold text-stone-900"
                  >
                    Quick Parent Intro
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    Tell us who is setting up Kids Mode. Next, pick languages,
                    channels, and daily screen time before YouTube Shorts start.
                  </p>
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-stone-700">
                    <User className="h-3.5 w-3.5 text-amber-600" />
                    Parent Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={parentName}
                    onChange={(e) => setParentName(e.target.value)}
                    placeholder="e.g. Priya Sharma or Aarav's Dad"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-700">
                    Email Address{" "}
                    <span className="font-normal text-stone-500">
                      (optional — saves time if you verify a Parent account later)
                    </span>
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-200"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-700">
                    Child&apos;s Age Group{" "}
                    <span className="font-normal text-stone-500">(optional)</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {AGE_GROUPS.map((age) => {
                      const active = childAgeGroup === age;
                      return (
                        <button
                          key={age}
                          type="button"
                          onClick={() => setChildAgeGroup(age)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                            active
                              ? "border-amber-400 bg-amber-100 text-amber-900 shadow-sm"
                              : "border-stone-200 bg-white text-stone-600 hover:bg-amber-50/50"
                          }`}
                        >
                          {age}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3 text-sm font-extrabold text-white shadow-md transition hover:from-amber-600 hover:to-orange-600"
                >
                  Next: 60-Second Feed Setup
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <h2
                    id="demo-onboarding-title"
                    className="text-xl font-extrabold text-stone-900"
                  >
                    Customize {parentName.trim().split(/\s+/)[0]}&apos;s Kids Feed
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    Set your preferred rules for this demo. Later, tap the{" "}
                    <strong>Lock icon</strong> to verify your email and save custom
                    channels permanently.
                  </p>
                </div>

                {/* Languages */}
                <div className="rounded-2xl border border-stone-200 bg-white p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                    <Globe className="h-3.5 w-3.5 text-amber-600" />
                    Preferred Languages
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {LANGUAGES.map((lang) => {
                      const active = allowedLanguages.includes(lang.key);
                      return (
                        <button
                          key={lang.key}
                          type="button"
                          onClick={() => toggleLanguage(lang.key)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                            active
                              ? "border-emerald-400 bg-emerald-50 text-emerald-800"
                              : "border-stone-200 bg-stone-50 text-stone-500 hover:bg-stone-100"
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          {lang.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mixed vs Strict Channels */}
                <div className="rounded-2xl border border-stone-200 bg-white p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                    <Tv className="h-3.5 w-3.5 text-amber-600" />
                    Channel Filtering Mode
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setTrustedChannelsOnly(false)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        !trustedChannelsOnly
                          ? "border-amber-400 bg-amber-50/80 ring-1 ring-amber-300"
                          : "border-stone-200 bg-stone-50/50 hover:bg-stone-50"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                        <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                        Mixed Mode
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-stone-600">
                        Starter channels first, plus today&apos;s filtered theme Shorts.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setTrustedChannelsOnly(true)}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        trustedChannelsOnly
                          ? "border-emerald-400 bg-emerald-50/80 ring-1 ring-emerald-300"
                          : "border-stone-200 bg-stone-50/50 hover:bg-stone-50"
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                        Strict Channels Only
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-stone-600">
                        Only Shorts from approved starter channels below.
                      </p>
                    </button>
                  </div>

                  {defaultChannelTitles.length > 0 && (
                    <div className="mt-2.5 border-t border-stone-100 pt-2">
                      <p className="mb-1 text-[11px] font-semibold text-stone-500">
                        Included Starter Channels:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {defaultChannelTitles.slice(0, 6).map((title) => (
                          <span
                            key={title}
                            className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900"
                          >
                            {title}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Daily Screen-Time Limit */}
                <div className="rounded-2xl border border-stone-200 bg-white p-3.5">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-stone-800">
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    Daily Screen-Time Limit
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {TIME_LIMITS.map((opt) => {
                      const active = dailyMinutesLimit === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setDailyMinutesLimit(opt.value)}
                          className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                            active
                              ? "border-amber-400 bg-amber-100 text-amber-900"
                              : "border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {error && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {error}
                  </p>
                )}

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setError("");
                      setStep(1);
                    }}
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-xs font-bold text-stone-700 hover:bg-stone-50"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={handleFinishSetup}
                    disabled={submitting}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3 text-sm font-extrabold text-white shadow-md transition hover:from-amber-600 hover:to-orange-600 disabled:opacity-70"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    {submitting ? "Starting Feed..." : "Save & Open Kids Mode"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
