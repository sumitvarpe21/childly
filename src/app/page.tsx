import type { Metadata } from "next";
import Link from "next/link";
import {
  Play,
  ShieldCheck,
  CalendarDays,
  Lock,
  Smartphone,
  Ban,
  Youtube,
  ArrowRight,
  HeartHandshake,
  Volume2,
  RefreshCw,
  CheckCircle2,
  MoreVertical,
  Share,
  MessageSquareHeart,
  ChevronUp,
} from "lucide-react";
import { ChildlyLogo } from "@/components/ChildlyLogo";
import {
  DAY_LABELS,
  DAYS_OF_WEEK,
  DEFAULT_WEEKLY_MAP,
} from "@/lib/constants";

export const metadata: Metadata = {
  title: {
    absolute: "childly — Safe, Scheduled YouTube Shorts for Kids",
  },
  description:
    "childly gives parents full control over YouTube Shorts with trusted channels, a 7-day character-building curriculum, PIN lock, and content blocklists in Marathi, Hindi, and English.",
  alternates: {
    canonical: "/",
  },
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40 text-stone-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-amber-200/70 bg-[#FFFBF2]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <ChildlyLogo size="md" />

          <div className="flex items-center gap-2.5">
            <Link
              href="/parent"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50"
            >
              <Lock className="h-3.5 w-3.5 text-amber-600" />
              Parent Login
            </Link>
            <Link
              href="/watch"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:from-amber-600 hover:to-orange-600"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Kids Mode
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 pt-10 md:pt-14">
        {/* Hero */}
        <section className="mx-auto max-w-3xl text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-3.5 py-1.5 text-xs font-bold text-amber-800 shadow-sm">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Parent-Controlled YouTube Shorts for Character Building
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-5xl sm:leading-tight">
            Intentional YouTube Shorts,{" "}
            <span className="text-amber-600">Scheduled by Parents</span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
            Replace random algorithms, crude humor, and open search with a
            calm, day-by-day character-building feed. Pick up to 5 trusted
            YouTube channels or let every Short be filtered by your weekly
            theme, language preferences, and blocklist rules.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/watch"
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-3.5 text-sm font-extrabold text-white shadow-md transition hover:from-amber-600 hover:to-orange-600"
            >
              <Play className="h-4 w-4 fill-white" />
              Try Demo Kids Feed
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/parent"
              className="inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-6 py-3.5 text-sm font-bold text-stone-800 shadow-sm transition hover:border-amber-300 hover:bg-amber-50"
            >
              <Lock className="h-4 w-4 text-amber-600" />
              Parent Sign Up / Login
            </Link>
          </div>
        </section>

        {/* Why Childly Exists (3-Line Parent Note) */}
        <section className="mx-auto mt-10 max-w-3xl rounded-3xl border border-amber-200 bg-white/95 p-5 shadow-sm sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <HeartHandshake className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-amber-800">
                Why Childly Exists
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-700">
                Short-form videos are part of everyday life, but open feeds
                pull children toward mindless pranks, loud slang, and random
                recommendations. We built childly so parents—not algorithms—shape
                their child&apos;s character through daily values, Indian heritage,
                saints, science, and trusted channels in Marathi, Hindi, and
                English.
              </p>
            </div>
          </div>
        </section>

        {/* Side-by-Side Visual Preview: Kids Mode vs PIN-Locked Parent Hub */}
        <section className="mt-12">
          <div className="mb-6 text-center">
            <h2 className="text-xl font-extrabold text-stone-900 sm:text-2xl">
              Two Screens: Calm for Kids, Complete Control for Parents
            </h2>
            <p className="mt-1 text-xs text-stone-600 sm:text-sm">
              Zero search bar or distracting sidebars in Kids Mode—protected by a
              4–6 digit Parent PIN.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            {/* Phone Frame 1: Kids Mode */}
            <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-extrabold text-emerald-800">
                  1. Kids Mode (/watch)
                </span>
                <span className="text-[11px] font-semibold text-stone-500">
                  No open search • Swipe only
                </span>
              </div>

              <div className="mx-auto max-w-[260px] rounded-[30px] border-4 border-stone-800 bg-[#FFFBF2] p-2.5 shadow-lg">
                {/* Mock Kids Top Bar */}
                <div className="mb-2 flex items-center justify-between rounded-2xl bg-white px-2.5 py-1.5 shadow-sm">
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold text-stone-900">
                      childly
                    </p>
                    <p className="truncate text-[9px] font-semibold text-amber-700">
                      Wednesday • Saints &amp; Moral Stories
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                      <Volume2 className="h-3 w-3" />
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-200 text-stone-600">
                      <RefreshCw className="h-3 w-3" />
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full border border-stone-200 text-amber-600">
                      <Lock className="h-3 w-3" />
                    </span>
                  </div>
                </div>

                {/* Mock 9:16 Vertical Short Stage */}
                <div className="relative flex aspect-[9/14] flex-col justify-between overflow-hidden rounded-2xl bg-gradient-to-b from-amber-900 via-stone-900 to-stone-950 p-3 text-white">
                  <div className="flex items-center justify-between">
                    <span className="rounded-full bg-black/50 px-2 py-0.5 text-[9px] font-bold text-amber-200">
                      Trusted Channel
                    </span>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/15">
                      <Play className="h-3 w-3 fill-white" />
                    </span>
                  </div>

                  <div className="my-auto text-center">
                    <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/25 text-amber-300">
                      <Play className="ml-0.5 h-6 w-6 fill-amber-300" />
                    </div>
                    <p className="text-xs font-bold leading-snug text-white">
                      Sant Tukaram Moral Story for Kids
                    </p>
                    <p className="mt-1 text-[10px] text-stone-300">
                      Zero unrelated suggestions
                    </p>
                  </div>

                  <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-amber-200">
                    <ChevronUp className="h-3.5 w-3.5" />
                    Swipe up for next approved Short
                  </div>
                </div>

                {/* Mock Caption Bar Below Frame */}
                <div className="mt-2 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5">
                  <p className="truncate text-[10px] font-bold text-stone-800">
                    Sant Tukaram — Kindness &amp; Truth
                  </p>
                  <p className="text-[9px] text-stone-500">Sanskar Stories</p>
                </div>
              </div>
            </div>

            {/* Phone Frame 2: PIN-Locked Parent Hub */}
            <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full bg-amber-100 px-3 py-1 text-[11px] font-extrabold text-amber-800">
                  2. PIN-Locked Parent Hub (/parent)
                </span>
                <span className="text-[11px] font-semibold text-stone-500">
                  Rate-limited 4–6 digit PIN
                </span>
              </div>

              <div className="mx-auto max-w-[260px] rounded-[30px] border-4 border-stone-800 bg-[#FFFBF2] p-2.5 shadow-lg">
                {/* Mock Parent Header */}
                <div className="mb-2 flex items-center justify-between rounded-2xl bg-white px-2.5 py-1.5 shadow-sm">
                  <span className="text-[11px] font-extrabold text-stone-900">
                    Parent Hub
                  </span>
                  <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[9px] font-bold text-white">
                    PIN Unlocked
                  </span>
                </div>

                {/* Mock Trusted Channels Box */}
                <div className="mb-2 rounded-2xl border border-amber-200 bg-white p-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[10px] font-extrabold text-stone-900">
                      Trusted Channels (2/5)
                    </p>
                    <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[8px] font-bold text-white">
                      Strict ON
                    </span>
                  </div>
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center justify-between rounded-xl bg-stone-50 px-2 py-1">
                      <span className="text-[10px] font-bold text-stone-800">
                        @DeepthiAcademy
                      </span>
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-stone-50 px-2 py-1">
                      <span className="text-[10px] font-bold text-stone-800">
                        @SanskarStories
                      </span>
                      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    </div>
                  </div>
                </div>

                {/* Mock Schedule & PIN Lock Mini Preview */}
                <div className="mb-2 rounded-2xl border border-stone-200 bg-white p-2.5">
                  <p className="text-[10px] font-extrabold text-stone-900">
                    Weekly Schedule
                  </p>
                  <div className="mt-1.5 grid grid-cols-2 gap-1 text-[9px]">
                    <span className="rounded-lg bg-amber-50 px-1.5 py-1 font-bold text-amber-900">
                      Mon: Knowledge
                    </span>
                    <span className="rounded-lg bg-amber-50 px-1.5 py-1 font-bold text-amber-900">
                      Tue: History
                    </span>
                    <span className="rounded-lg bg-amber-50 px-1.5 py-1 font-bold text-amber-900">
                      Wed: Saints
                    </span>
                    <span className="rounded-lg bg-amber-50 px-1.5 py-1 font-bold text-amber-900">
                      Fri: Science
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-stone-200 bg-white p-2.5 text-center">
                  <p className="text-[9px] font-bold text-stone-500">
                    Kids-Lock Keypad
                  </p>
                  <div className="mt-1 flex justify-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                    <span className="h-2 w-2 rounded-full bg-amber-500" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Safety Pledge Pillars */}
        <section className="mt-12 grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <CalendarDays className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-stone-900">
              7-Day Character Schedule
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              Assign specific themes and languages (Marathi, Hindi, English) to
              each day—from History on Tuesday to Science on Friday.
            </p>
          </div>

          <div className="rounded-3xl border border-emerald-200/80 bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <Ban className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-stone-900">
              Strict Allow &amp; Block Shield
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              Zero open search bar and zero unapproved recommendations. Pick up
              to 5 trusted channels or block keywords and creators anytime.
            </p>
          </div>

          <div className="rounded-3xl border border-indigo-200/80 bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
              <Smartphone className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-stone-900">
              Install on your phone in 2 taps
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              <strong>No Play Store needed.</strong> Add{" "}
              <strong>childly</strong> to your home screen so Kids Mode opens
              full-screen without browser bars or accidental taps.
            </p>
          </div>
        </section>

        {/* Visual 2-Tap Phone Install Walkthrough */}
        <section className="mt-8 rounded-3xl border border-indigo-200/80 bg-white p-6 shadow-sm">
          <h2 className="text-base font-extrabold text-stone-900">
            How to Install on Your Phone in 2 Taps (No Play Store Needed)
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-stone-50 p-4">
              <p className="text-xs font-extrabold text-stone-900">
                Android (Google Chrome)
              </p>
              <ol className="mt-2 space-y-1.5 text-xs text-stone-600">
                <li className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                    1
                  </span>
                  Open <strong className="text-stone-800">childly.in</strong> in
                  Chrome and tap{" "}
                  <MoreVertical className="inline h-3.5 w-3.5 text-stone-700" />{" "}
                  (top right).
                </li>
                <li className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-[10px] font-bold text-white">
                    2
                  </span>
                  Tap <strong className="text-stone-800">Add to Home screen</strong>{" "}
                  (or <strong className="text-stone-800">Install app</strong>).
                </li>
              </ol>
            </div>

            <div className="rounded-2xl bg-stone-50 p-4">
              <p className="text-xs font-extrabold text-stone-900">
                iPhone / iPad (Safari)
              </p>
              <ol className="mt-2 space-y-1.5 text-xs text-stone-600">
                <li className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                    1
                  </span>
                  Open <strong className="text-stone-800">childly.in</strong> in
                  Safari and tap{" "}
                  <Share className="inline h-3.5 w-3.5 text-stone-700" />{" "}
                  (Share).
                </li>
                <li className="flex items-center gap-2">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-600 text-[10px] font-bold text-white">
                    2
                  </span>
                  Tap{" "}
                  <strong className="text-stone-800">Add to Home Screen</strong>.
                </li>
              </ol>
            </div>
          </div>
        </section>

        {/* 7-Day Weekly Theme Preview */}
        <section className="mt-10 rounded-3xl border border-amber-200 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold text-stone-900">
                Default Weekly Character Curriculum
              </h2>
              <p className="text-xs text-stone-500">
                Fully customizable per day after signing in to your Parent
                account
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-500">
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1">
                <Youtube className="h-3.5 w-3.5 text-red-600" />
                YouTube Shorts Only
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {DAYS_OF_WEEK.map((day) => {
              const info = DEFAULT_WEEKLY_MAP[day];
              return (
                <div
                  key={day}
                  className="rounded-2xl border border-stone-200/80 bg-amber-50/40 p-4"
                >
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-700">
                    {DAY_LABELS[day]}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-stone-900">
                    {info.themes.join(" • ")}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    {info.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Early Parent Feedback CTA (Zero Fake Quotes) */}
        <section className="mt-10 rounded-3xl border border-emerald-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                <MessageSquareHeart className="h-4 w-4" />
                Parent Community Feedback
              </p>
              <h2 className="mt-1 text-lg font-extrabold text-stone-900">
                Tried childly with your kids? Share your honest experience
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">
                We are collecting genuine quotes from parents using childly in
                their daily routine to feature right here on the homepage.
              </p>
            </div>
            <Link
              href="/contact?topic=review"
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
            >
              Share Parent Quote
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        {/* FAQ + Structured Data for Search Engines */}
        <section className="mt-10 rounded-3xl border border-stone-200/80 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-stone-900">
            Frequently Asked Questions about childly
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl bg-stone-50 p-4">
              <h3 className="text-sm font-bold text-stone-900">
                What is childly (childly.in)?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                childly is a parent-controlled web app for YouTube Shorts that
                replaces open algorithmic feeds with daily character-building
                themes and parent-picked trusted channels.
              </p>
            </div>
            <div className="rounded-2xl bg-stone-50 p-4">
              <h3 className="text-sm font-bold text-stone-900">
                How does filtering work in Kids Mode?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                Only YouTube Shorts matching your trusted channels or
                today&apos;s scheduled theme, allowed languages, and safety
                rules appear—with zero open search and a PIN-locked Parent Hub.
              </p>
            </div>
            <div className="rounded-2xl bg-stone-50 p-4">
              <h3 className="text-sm font-bold text-stone-900">
                Which languages does childly support?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                Parents can filter each weekday across Marathi, Hindi, and
                English stories covering Knowledge, History, Saints, Mythology,
                Science, and Life Skills.
              </p>
            </div>
          </div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                "@context": "https://schema.org",
                "@type": "FAQPage",
                mainEntity: [
                  {
                    "@type": "Question",
                    name: "What is childly (childly.in)?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "childly is a parent-controlled web app for YouTube Shorts that replaces open algorithmic feeds with daily character-building themes and up to 5 trusted parent channels.",
                    },
                  },
                  {
                    "@type": "Question",
                    name: "How does filtering work in Kids Mode?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "Only YouTube Shorts matching today's scheduled theme or parent trusted channels, allowed languages, and parent blocklists appear—with zero open search and a PIN-locked Parent Hub.",
                    },
                  },
                  {
                    "@type": "Question",
                    name: "Which languages does childly support?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "Parents can filter each weekday across Marathi, Hindi, and English stories covering Knowledge, History, Saints, Mythology, Science, and Life Skills.",
                    },
                  },
                ],
              }),
            }}
          />
        </section>
      </main>

      <footer className="border-t border-amber-200/70 bg-white/70 py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-stone-500">
          <p>
            <strong className="text-stone-800">childly</strong> (childly.in) —
            Parent-controlled YouTube Shorts for Kids.
          </p>
          <nav className="flex flex-wrap items-center gap-4 font-semibold">
            <Link href="/watch" className="hover:text-amber-700">
              Kids Mode
            </Link>
            <Link href="/parent" className="hover:text-amber-700">
              Parent Hub
            </Link>
            <Link href="/privacy" className="hover:text-amber-700">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-amber-700">
              Terms
            </Link>
            <Link href="/refund-policy" className="hover:text-amber-700">
              Refund Policy
            </Link>
            <Link href="/contact" className="hover:text-amber-700">
              Contact
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
