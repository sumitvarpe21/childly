import React from "react";
import Link from "next/link";
import { Lock, Play } from "lucide-react";
import { ChildlyLogo } from "./ChildlyLogo";

interface TrustPageShellProps {
  title: string;
  subtitle: string;
  lastUpdated?: string;
  children: React.ReactNode;
}

export function TrustPageShell({
  title,
  subtitle,
  lastUpdated,
  children,
}: TrustPageShellProps) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40 text-stone-900">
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

      <main className="mx-auto max-w-3xl px-4 py-10">
        <div className="rounded-3xl border border-amber-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="border-b border-stone-100 pb-5">
            <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 text-sm text-stone-600">{subtitle}</p>
            {lastUpdated && (
              <p className="mt-2 text-xs font-semibold text-stone-400">
                Last updated: {lastUpdated}
              </p>
            )}
          </div>

          <div className="mt-6 space-y-5 text-sm leading-relaxed text-stone-700">
            {children}
          </div>
        </div>
      </main>

      <footer className="border-t border-amber-200/70 bg-white/70 py-6">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 text-xs text-stone-500">
          <p>
            <strong className="text-stone-800">childly</strong> (childly.in) —
            Parent-controlled YouTube Shorts for Kids.
          </p>
          <nav className="flex flex-wrap items-center gap-4 font-semibold">
            <Link href="/" className="hover:text-amber-700">
              Home
            </Link>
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
