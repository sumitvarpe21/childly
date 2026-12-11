"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { ChildlyLogo } from "./ChildlyLogo";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "childly_pwa_install_dismissed_at_v1";
const DISMISS_TTL_MS = 1000 * 60 * 60 * 24 * 3; // 3 days

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIosPrompt, setIsIosPrompt] = useState(false);
  const [visible, setVisible] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Register service worker required for Android/Chrome WebAPK install prompt
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => {});
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone ===
        true;
    if (isStandalone) return;

    // Do not show inside Instagram/FB WebViews since they cannot install PWAs directly
    const ua = navigator.userAgent || "";
    const isInAppWebView =
      /instagram|fbav|fban|fb_iab|whatsapp|snapchat|line\/|; wv\)/i.test(ua);
    if (isInAppWebView) return;

    try {
      const dismissedRaw = window.localStorage.getItem(DISMISS_KEY);
      if (dismissedRaw && Date.now() - Number(dismissedRaw) < DISMISS_TTL_MS) {
        return;
      }
    } catch {
      // Ignore storage failures
    }

    const isIos =
      /iphone|ipad|ipod/i.test(ua) &&
      !/crios|fxios|edgios/i.test(ua);
    if (isIos) {
      setIsIosPrompt(true);
      setVisible(true);
    }

    function handleBeforeInstallPrompt(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setVisible(true);
    }

    function handleAppInstalled() {
      setVisible(false);
      setDeferredPrompt(null);
    }

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (!visible || (!deferredPrompt && !isIosPrompt)) {
    return null;
  }

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setVisible(false);
        setDeferredPrompt(null);
      }
    } catch {
      // Ignore user cancellation
    } finally {
      setInstalling(false);
    }
  }

  function handleDismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // Ignore
    }
  }

  return (
    <div className="fixed inset-x-0 bottom-3 z-50 mx-auto max-w-md px-3">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-white/95 p-3 shadow-2xl backdrop-blur-md">
        <div className="flex min-w-0 items-center gap-2.5">
          <ChildlyLogo size="sm" showText={false} />
          <div className="min-w-0">
            <p className="truncate text-xs font-extrabold text-stone-900">
              Install childly App
            </p>
            <p className="truncate text-[11px] text-stone-600">
              {isIosPrompt ? (
                <span className="inline-flex items-center gap-1">
                  Tap <Share className="inline h-3 w-3 text-amber-600" /> → Add
                  to Home Screen
                </span>
              ) : (
                "Full-screen Kids Mode without browser bar"
              )}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              disabled={installing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:from-amber-600 hover:to-orange-600 disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {installing ? "Opening..." : "Install"}
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Dismiss install alert"
            className="rounded-xl p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
