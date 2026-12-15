"use client";

import React, { useState } from "react";
import Link from "next/link";
import Script from "next/script";
import { CheckCircle2, Sparkles, ShieldCheck, ArrowRight } from "lucide-react";
import { FAMILY_PRO_PLANS, PlanCode } from "@/lib/billing";

interface PricingClientProps {
  paymentsConfigured: boolean;
  isLoggedIn: boolean;
  currentPlanTier: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

export function PricingClient({
  paymentsConfigured,
  isLoggedIn,
  currentPlanTier,
}: PricingClientProps) {
  const [billingCycle, setBillingCycle] = useState<PlanCode>("PRO_YEARLY");
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const selectedPlan = FAMILY_PRO_PLANS[billingCycle];

  async function handleUpgrade() {
    if (!paymentsConfigured || loading) return;
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planCode: billingCycle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({
          type: "err",
          text: data.error || "Please sign in on /parent to upgrade.",
        });
        return;
      }

      if (!window.Razorpay) {
        setStatusMsg({
          type: "err",
          text: "Payment popup failed to load. Please refresh and try again.",
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency,
        name: "childly",
        description: selectedPlan.name,
        order_id: data.orderId,
        prefill: data.prefill,
        theme: { color: "#F59E0B" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/billing/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json().catch(() => ({}));
          if (!verifyRes.ok) {
            setStatusMsg({
              type: "err",
              text:
                verifyData.error ||
                "Payment verification failed. Contact support@childly.in.",
            });
            return;
          }
          setStatusMsg({
            type: "ok",
            text: "Welcome to childly Family Pro! Your account is upgraded.",
          });
        },
      });
      rzp.open();
    } catch {
      setStatusMsg({
        type: "err",
        text: "Network error starting checkout. Please try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {paymentsConfigured && (
        <Script
          src="https://checkout.razorpay.com/v1/checkout.js"
          strategy="lazyOnload"
        />
      )}

      {!paymentsConfigured && (
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/80 p-4 text-center text-xs font-semibold text-emerald-900">
          <strong>Early Access Beta:</strong> All Family Pro controls are
          currently <strong>100% free</strong> with zero card required! Paid
          subscriptions below activate once Razorpay billing is turned on.
        </div>
      )}

      {statusMsg && (
        <div
          className={`rounded-2xl px-4 py-3 text-xs font-bold ${
            statusMsg.type === "ok"
              ? "bg-emerald-100 text-emerald-900"
              : "bg-rose-100 text-rose-800"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Cycle Switch */}
      <div className="flex justify-center">
        <div className="inline-flex rounded-2xl border border-amber-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setBillingCycle("PRO_MONTHLY")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              billingCycle === "PRO_MONTHLY"
                ? "bg-amber-500 text-white"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Monthly (₹99/mo)
          </button>
          <button
            type="button"
            onClick={() => setBillingCycle("PRO_YEARLY")}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              billingCycle === "PRO_YEARLY"
                ? "bg-amber-500 text-white"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Yearly (₹799/yr — Save 33%)
          </button>
        </div>
      </div>

      {/* Plan Comparison */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Free Tier */}
        <div className="flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-stone-900">
                Free Starter
              </h2>
              <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                ₹0 Forever
              </span>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              Everything you need to start intentional screen time today.
            </p>
            <p className="mt-4 text-3xl font-extrabold text-stone-900">₹0</p>

            <ul className="mt-5 space-y-2.5 text-xs text-stone-700">
              {[
                "7-Day Character Building Schedule (Mon–Sun)",
                "Marathi, Hindi & English filtering",
                "Admin Default Trusted Channels (editable)",
                "Kids-Lock 4–6 digit Parent PIN",
                "Keyword & creator blocklists",
                "Optional Daily Screen-Time Limit",
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <Link
            href="/parent"
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs font-bold text-stone-800 hover:bg-amber-50"
          >
            <ShieldCheck className="h-4 w-4 text-amber-600" />
            {isLoggedIn ? "Open Parent Hub" : "Start Free Account"}
          </Link>
        </div>

        {/* Family Pro Tier */}
        <div className="flex flex-col justify-between rounded-3xl border-2 border-amber-400 bg-white p-6 shadow-md">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-lg font-extrabold text-stone-900">
                <Sparkles className="h-4 w-4 text-amber-500" />
                Family Pro
              </h2>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                UPI / Cards • 7-Day Refund
              </span>
            </div>
            <p className="mt-1 text-xs text-stone-500">
              {selectedPlan.description}
            </p>
            <p className="mt-4 text-3xl font-extrabold text-stone-900">
              ₹{selectedPlan.priceInr}
              <span className="ml-1 text-xs font-semibold text-stone-500">
                /{billingCycle === "PRO_MONTHLY" ? "month" : "year"}
              </span>
            </p>

            <ul className="mt-5 space-y-2.5 text-xs text-stone-700">
              {[
                "Everything in Free Starter",
                "Up to 5 Custom YouTube Channels + Strict Allowlist Mode",
                "Unlimited Daily Filtered Shorts & Watch Activity Log",
                "Priority Parent Support via support@childly.in",
                "Early access to Multiple Child Profiles & Bedtime Lock",
              ].map((feat) => (
                <li key={feat} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {currentPlanTier === "PRO" ? (
            <div className="mt-6 rounded-2xl bg-emerald-100 px-4 py-3 text-center text-xs font-extrabold text-emerald-900">
              Active Family Pro Plan ✓
            </div>
          ) : paymentsConfigured ? (
            isLoggedIn ? (
              <button
                type="button"
                disabled={loading}
                onClick={handleUpgrade}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 text-xs font-extrabold text-white shadow-sm hover:from-amber-600 hover:to-orange-600 disabled:opacity-60"
              >
                {loading
                  ? "Opening Razorpay..."
                  : `Upgrade with UPI / Card (₹${selectedPlan.priceInr})`}
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <Link
                href="/parent"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 text-xs font-extrabold text-white shadow-sm hover:from-amber-600 hover:to-orange-600"
              >
                Log In on /parent to Upgrade
                <ArrowRight className="h-4 w-4" />
              </Link>
            )
          ) : (
            <Link
              href="/parent"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 text-xs font-extrabold text-white shadow-sm hover:from-amber-600 hover:to-orange-600"
            >
              Unlocked Free During Beta — Open Parent Hub
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
