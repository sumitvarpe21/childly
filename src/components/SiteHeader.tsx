"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Lock,
  Menu,
  Play,
  X,
  Home,
  CreditCard,
  Mail,
  Shield,
  FileText,
  RotateCcw,
} from "lucide-react";
import { ChildlyLogo } from "./ChildlyLogo";

export function SiteHeader() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-amber-200/80 bg-[#FFFBF2]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <ChildlyLogo size="md" />

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-2 md:flex">
            <Link
              href="/pricing"
              className="rounded-full px-3.5 py-2 text-xs font-bold text-stone-600 transition hover:bg-amber-50 hover:text-amber-800"
            >
              Pricing
            </Link>
            <Link
              href="/contact"
              className="rounded-full px-3.5 py-2 text-xs font-bold text-stone-600 transition hover:bg-amber-50 hover:text-amber-800"
            >
              Contact
            </Link>
            <Link
              href="/parent"
              className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-bold text-stone-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50 whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5 text-amber-600" />
              Parent Login
            </Link>
            <Link
              href="/watch"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:from-amber-600 hover:to-orange-600 whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5 fill-white" />
              Kids Mode
            </Link>
          </nav>

          {/* Mobile Compact Header + Sidebar Trigger */}
          <div className="flex items-center gap-2 md:hidden">
            <Link
              href="/watch"
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm whitespace-nowrap"
            >
              <Play className="h-3 w-3 fill-white" />
              Kids Mode
            </Link>
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-700 shadow-sm hover:border-amber-300 hover:bg-amber-50"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Sidebar Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 bg-stone-950/45 backdrop-blur-xs"
          />
          <aside className="relative ml-auto flex h-full w-72 max-w-[85vw] flex-col justify-between border-l border-amber-200 bg-[#FFFBF2] p-5 shadow-2xl">
            <div>
              <div className="mb-5 flex items-center justify-between border-b border-amber-200/70 pb-4">
                <ChildlyLogo size="sm" />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1.5">
                <p className="px-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-stone-400">
                  Navigation
                </p>
                <Link
                  href="/"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold text-stone-800 hover:bg-amber-100/60"
                >
                  <Home className="h-4 w-4 text-amber-600" />
                  Home
                </Link>
                <Link
                  href="/watch"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-2.5 text-sm font-bold text-white shadow-sm"
                >
                  <Play className="h-4 w-4 fill-white" />
                  Kids Mode
                </Link>
                <Link
                  href="/parent"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl border border-amber-200 bg-white px-3 py-2.5 text-sm font-bold text-stone-800 hover:bg-amber-50"
                >
                  <Lock className="h-4 w-4 text-amber-600" />
                  Parent Hub / Login
                </Link>
                <Link
                  href="/pricing"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-bold text-stone-700 hover:bg-amber-100/60"
                >
                  <CreditCard className="h-4 w-4 text-emerald-600" />
                  Pricing Plans
                </Link>
              </div>

              <div className="mt-6 space-y-1">
                <p className="px-2 pb-1 text-[10px] font-extrabold uppercase tracking-wider text-stone-400">
                  Support &amp; Trust
                </p>
                <Link
                  href="/contact"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-white"
                >
                  <Mail className="h-3.5 w-3.5 text-stone-500" />
                  Contact Support
                </Link>
                <Link
                  href="/privacy"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-white"
                >
                  <Shield className="h-3.5 w-3.5 text-stone-500" />
                  Privacy Policy
                </Link>
                <Link
                  href="/terms"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-white"
                >
                  <FileText className="h-3.5 w-3.5 text-stone-500" />
                  Terms of Use
                </Link>
                <Link
                  href="/refund-policy"
                  onClick={() => setDrawerOpen(false)}
                  className="flex items-center gap-3 rounded-2xl px-3 py-2 text-xs font-semibold text-stone-600 hover:bg-white"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-stone-500" />
                  Refund Policy
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-white p-3 text-center">
              <p className="text-[11px] font-bold text-stone-700">
                Need Parent Help?
              </p>
              <p className="text-[11px] font-semibold text-amber-700">
                support@childly.in
              </p>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
