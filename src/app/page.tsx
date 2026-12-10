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
  Instagram,
  ArrowRight,
} from "lucide-react";
import { ChildlyLogo } from "@/components/ChildlyLogo";
import {
  DAY_LABELS,
  DAYS_OF_WEEK,
  DEFAULT_WEEKLY_MAP,
} from "@/lib/constants";

export const metadata: Metadata = {
  title: {
    absolute: "childly — Safe, Scheduled YouTube Shorts & Reels for Kids",
  },
  description:
    "childly gives parents full control over short-form videos with a 7-day character-building curriculum, PIN lock, and content blocklists in Marathi, Hindi, and English.",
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
            Parent-Controlled YouTube Shorts &amp; Instagram Reels
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-stone-900 sm:text-5xl sm:leading-tight">
            Intentional Short-Form Video,{" "}
            <span className="text-amber-600">Scheduled by Parents</span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-stone-600 sm:text-base">
            Replace random algorithms, crude humor, and open search with a
            calm, day-by-day character-building feed. Every Short or Reel is
            filtered by your weekly theme, language preferences, and blocklist
            rules.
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

        {/* Safety Pledge Pillars */}
        <section className="mt-14 grid gap-4 md:grid-cols-3">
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
              Zero open search bar and zero unapproved recommendations. Block
              specific keywords, creators, or individual URLs across your
              family&apos;s feed.
            </p>
          </div>

          <div className="rounded-3xl border border-indigo-200/80 bg-white p-5 shadow-sm">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
              <Smartphone className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-stone-900">
              Home-Screen Kids App (PWA)
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
              Add <strong>childly</strong> to your phone&apos;s Home Screen to
              hide the browser bar and launch straight into full-screen swipe
              Kids Mode (<code className="font-semibold">/watch</code>).
            </p>
          </div>
        </section>

        {/* 7-Day Weekly Theme Preview */}
        <section className="mt-14 rounded-3xl border border-amber-200 bg-white p-6 shadow-sm">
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
                YouTube Shorts
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1">
                <Instagram className="h-3.5 w-3.5 text-pink-600" />
                Instagram Reels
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
                childly is a parent-controlled short-form video web app for
                YouTube Shorts and Instagram Reels that replaces open algorithmic
                feeds with daily character-building themes.
              </p>
            </div>
            <div className="rounded-2xl bg-stone-50 p-4">
              <h3 className="text-sm font-bold text-stone-900">
                How does filtering work in Kids Mode?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-600">
                Only Shorts &amp; Reels matching today&apos;s scheduled theme,
                allowed languages, and safety rules appear—with zero open search
                and a PIN-locked Parent Hub.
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
                      text: "childly is a parent-controlled short-form video web app for YouTube Shorts and Instagram Reels that replaces open algorithmic feeds with daily character-building themes.",
                    },
                  },
                  {
                    "@type": "Question",
                    name: "How does filtering work in Kids Mode?",
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: "Only Shorts and Reels matching today's scheduled theme, allowed languages, and parent blocklists appear—with zero open search and a PIN-locked Parent Hub.",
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
            Parent-controlled YouTube Shorts &amp; Instagram Reels for Kids.
          </p>
          <nav className="flex items-center gap-4 font-semibold">
            <Link href="/watch" className="hover:text-amber-700">
              Kids Mode
            </Link>
            <Link href="/parent" className="hover:text-amber-700">
              Parent Hub
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
