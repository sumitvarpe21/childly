import type { Metadata } from "next";
import Link from "next/link";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "Refund and cancellation policy for childly. Currently 100% free; upcoming paid plans include a 7-day refund policy.",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyPage() {
  return (
    <TrustPageShell
      title="Refund & Cancellation Policy"
      subtitle="Simple, transparent terms—currently 100% free for all families."
      lastUpdated="December 2026"
    >
      <section className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-950">
        <p className="font-bold">Current Status: 100% Free</p>
        <p className="mt-1 text-xs leading-relaxed">
          childly is currently <strong>100% free</strong> with no active
          subscription charges or payment collection. You will never be billed
          without explicitly choosing a paid plan after pricing is announced.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          1. Upcoming Paid Plans — 7-Day Refund Guarantee
        </h2>
        <p>
          Once paid family plans launch, a{" "}
          <strong>7-day refund policy</strong> will apply: if you are not
          satisfied with a paid subscription, you may request a full refund
          within <strong>7 days</strong> of your initial charge or renewal
          through our{" "}
          <Link href="/contact" className="font-bold text-amber-700 underline">
            Contact page
          </Link>{" "}
          or by emailing{" "}
          <span className="font-semibold text-stone-900">support@childly.in</span>.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          2. Cancellation &amp; Processing Timeline
        </h2>
        <p>
          When subscriptions are active, you can cancel anytime before the next
          billing cycle so no future renewals occur. Approved refunds are
          credited back to your original payment method (UPI, card, or net
          banking) within <strong>5–7 business days</strong>.
        </p>
      </section>
    </TrustPageShell>
  );
}
