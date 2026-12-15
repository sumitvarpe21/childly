import React from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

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
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-amber-50 via-[#FFFBF2] to-emerald-50/40 text-stone-900">
      <SiteHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10">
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

      <SiteFooter />
    </div>
  );
}
