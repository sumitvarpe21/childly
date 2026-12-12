import type { Metadata } from "next";
import Link from "next/link";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "Terms of Use for childly — parent-controlled weekly scheduling and filtering for public YouTube Shorts.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <TrustPageShell
      title="Terms of Use"
      subtitle="Clear rules for using childly (childly.in) safely with your family."
      lastUpdated="December 2026"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          1. What childly Provides
        </h2>
        <p>
          childly provides parents with scheduling, trusted-channel allowlists,
          keyword/creator blocklists, and a distraction-free Kids Mode viewer
          over publicly available YouTube Shorts. childly does not host,
          upload, or claim ownership of third-party video files—all embedded
          videos remain hosted on YouTube and subject to YouTube&apos;s Terms of
          Service.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          2. Parent Supervision &amp; Account Security
        </h2>
        <p>
          Parent accounts are intended for adults (18+). You are responsible for
          keeping your password and Kids-Lock PIN private, reviewing your chosen
          trusted channels and blocklist settings, and supervising age
          appropriateness for your child.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          3. Acceptable Use
        </h2>
        <p>
          You agree not to attempt automated scraping, brute-force attacks, or
          bypassing security controls on childly. We may rate-limit or suspend
          accounts that abuse the platform.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          4. Service Availability &amp; Governing Law
        </h2>
        <p>
          childly is provided on an &ldquo;as-is&rdquo; basis. Because public
          videos and channel availability depend on third-party creators and
          YouTube embedding permissions, specific Shorts may occasionally be
          unavailable. These Terms are governed by the laws of India. For
          questions, reach out via our{" "}
          <Link href="/contact" className="font-bold text-amber-700 underline">
            Contact page
          </Link>
          .
        </p>
      </section>
    </TrustPageShell>
  );
}
