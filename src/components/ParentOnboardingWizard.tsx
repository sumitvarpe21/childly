"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Globe,
  Plus,
  Play,
  Sparkles,
  Youtube,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { LANGUAGES } from "@/lib/constants";
import { SCREEN_TIME_PRESETS } from "@/lib/screen-time";

interface WizardChannel {
  id: string;
  channelTitle: string;
  handle: string | null;
  isDefault?: boolean;
}

interface ParentOnboardingWizardProps {
  initialLanguages: string[];
  initialTrustedOnly: boolean;
  initialDailyMinutes: number;
  channels: WizardChannel[];
  defaultChannelsCount: number;
  onAddChannel: (input: string) => Promise<boolean>;
  onSyncDefaults: () => Promise<void>;
  onComplete: (result: {
    allowedLanguages: string[];
    trustedChannelsOnly: boolean;
    dailyMinutesLimit: number;
  }) => Promise<void>;
  onSkip: () => Promise<void>;
}

export function ParentOnboardingWizard({
  initialLanguages,
  initialTrustedOnly,
  initialDailyMinutes,
  channels,
  defaultChannelsCount,
  onAddChannel,
  onSyncDefaults,
  onComplete,
  onSkip,
}: ParentOnboardingWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedLangs, setSelectedLangs] = useState<string[]>(
    initialLanguages.length > 0 ? initialLanguages : ["MARATHI", "HINDI", "ENGLISH"]
  );
  const [trustedOnly, setTrustedOnly] = useState(initialTrustedOnly);
  const [dailyMinutes, setDailyMinutes] = useState(initialDailyMinutes);
  const [channelInput, setChannelInput] = useState("");
  const [addingChannel, setAddingChannel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  function toggleLang(lang: string) {
    setSelectedLangs((prev) => {
      if (prev.includes(lang)) {
        return prev.length > 1 ? prev.filter((l) => l !== lang) : prev;
      }
      return [...prev, lang];
    });
  }

  async function handleAddQuickChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!channelInput.trim() || addingChannel) return;
    setAddingChannel(true);
    try {
      const ok = await onAddChannel(channelInput.trim());
      if (ok) setChannelInput("");
    } finally {
      setAddingChannel(false);
    }
  }

  async function handleFinish() {
    if (saving) return;
    setSaving(true);
    try {
      await onComplete({
        allowedLanguages: selectedLangs,
        trustedChannelsOnly: trustedOnly,
        dailyMinutesLimit: dailyMinutes,
      });
      setDone(true);
    } finally {
      setSaving(false);
    }
  }

  if (done) {
    return (
      <section className="mb-6 rounded-3xl border-2 border-emerald-300 bg-white p-6 text-center shadow-md">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h2 className="text-lg font-extrabold text-stone-900">
          Your Family Feed is Ready!
        </h2>
        <p className="mx-auto mt-1 max-w-md text-xs text-stone-600">
          Languages, trusted channels, and screen-time preferences are saved.
          You can adjust anything anytime in your Parent Dashboard below.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2.5">
          <Link
            href="/watch"
            className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
          >
            <Play className="h-3.5 w-3.5 fill-white" />
            Launch Kids Mode Now
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mb-6 rounded-3xl border-2 border-amber-300 bg-white p-5 shadow-md sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <Sparkles className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-extrabold text-stone-900 sm:text-base">
              60-Second Family Setup (Step {step} of 3)
            </h2>
            <p className="text-[11px] text-stone-500">
              Personalize Kids Mode once—change anytime later.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onSkip}
          className="rounded-xl border border-stone-200 px-3 py-1.5 text-[11px] font-bold text-stone-600 hover:bg-stone-50"
        >
          Skip to Dashboard
        </button>
      </div>

      {/* Step Indicator */}
      <div className="mb-5 grid grid-cols-3 gap-2">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-full transition ${
              n <= step ? "bg-amber-500" : "bg-stone-200"
            }`}
          />
        ))}
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Globe className="h-4 w-4 text-amber-600" />
              1. Which languages should play for your child?
            </p>
            <p className="mt-1 text-xs text-stone-500">
              We&apos;ll apply your choice across all 7 weekdays automatically.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((lang) => {
              const active = selectedLangs.includes(lang);
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => toggleLang(lang)}
                  className={`rounded-2xl border px-4 py-2.5 text-xs font-bold transition ${
                    active
                      ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                      : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-amber-50"
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-600"
            >
              Next: Trusted Channels
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Youtube className="h-4 w-4 text-red-600" />
              2. Trusted Channels &amp; Feed Mode ({channels.length} loaded)
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Optionally add a favorite YouTube channel below and choose how
              strict Kids Mode should be.
            </p>
          </div>

          {channels.length === 0 && defaultChannelsCount > 0 && (
            <button
              type="button"
              onClick={onSyncDefaults}
              className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
            >
              Load {defaultChannelsCount} Admin Starter Channels
            </button>
          )}

          {channels.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {channels.slice(0, 8).map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700"
                >
                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                  {c.channelTitle}
                </span>
              ))}
            </div>
          )}

          <form
            onSubmit={handleAddQuickChannel}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={channelInput}
              onChange={(e) => setChannelInput(e.target.value)}
              placeholder="Optional: paste @handle or youtube.com/@Channel"
              className="w-full min-w-0 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-900 sm:flex-1"
            />
            <button
              type="submit"
              disabled={addingChannel || !channelInput.trim()}
              className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-bold text-white disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              {addingChannel ? "Adding..." : "Add Channel"}
            </button>
          </form>

          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setTrustedOnly(false)}
              className={`rounded-2xl border p-3 text-left transition ${
                !trustedOnly
                  ? "border-amber-500 bg-amber-50/80 ring-1 ring-amber-400"
                  : "border-stone-200 bg-white"
              }`}
            >
              <p className="text-xs font-extrabold text-stone-900">
                Trusted Channels + Daily Themes
              </p>
              <p className="mt-0.5 text-[11px] text-stone-600">
                Plays your trusted channels first, plus theme-filtered Shorts.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTrustedOnly(true)}
              className={`rounded-2xl border p-3 text-left transition ${
                trustedOnly
                  ? "border-emerald-600 bg-emerald-50/80 ring-1 ring-emerald-500"
                  : "border-stone-200 bg-white"
              }`}
            >
              <p className="text-xs font-extrabold text-stone-900">
                Strict: Only Trusted Channels
              </p>
              <p className="mt-0.5 text-[11px] text-stone-600">
                100% allowlist mode—only your trusted channels can play.
              </p>
            </button>
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-bold text-stone-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-amber-600"
            >
              Next: Daily Screen Time
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
              <Clock className="h-4 w-4 text-indigo-600" />
              3. Optional Daily Screen-Time Limit
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Keep Unlimited (recommended at start) or choose a daily minutes
              cap with automatic PIN pause.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {SCREEN_TIME_PRESETS.map((mins) => {
              const active = dailyMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDailyMinutes(mins)}
                  className={`rounded-2xl border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                      : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-indigo-50"
                  }`}
                >
                  {mins === 0 ? "Unlimited (Off)" : `${mins} min / day`}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="inline-flex items-center gap-1 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-bold text-stone-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? "Saving Setup..." : "Finish Setup"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
