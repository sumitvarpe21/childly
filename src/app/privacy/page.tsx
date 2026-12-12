import type { Metadata } from "next";
import Link from "next/link";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How childly protects parent accounts and keeps Kids Mode free of child sign-ups, open search, and ad tracking.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <TrustPageShell
      title="Privacy Policy"
      subtitle="Built for family safety—with zero child accounts and zero ad tracking."
      lastUpdated="December 2026"
    >
      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          1. Information We Collect (Parents Only)
        </h2>
        <p>
          childly only collects account information from parents or guardians
          who create an account on{" "}
          <code className="rounded bg-stone-100 px-1 py-0.5 text-xs">/parent</code>
          : your parent name, email address, securely hashed password, Kids-Lock
          PIN, trusted YouTube channels (up to 5), weekly schedule preferences,
          blocklist rules, and watch history logs for your family dashboard.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          2. Zero Child Accounts &amp; Zero Ad Tracking
        </h2>
        <p>
          Children never register, enter personal details, or use open search in
          Kids Mode (<code className="rounded bg-stone-100 px-1 py-0.5 text-xs">/watch</code>).
          We do not run behavioral advertising networks, sell family data, or
          share personal information with third-party data brokers.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          3. Embedded YouTube Shorts Player
        </h2>
        <p>
          Approved short-form videos play through YouTube&apos;s official
          embedded player (<code className="rounded bg-stone-100 px-1 py-0.5 text-xs">youtube.com/embed</code>).
          Playback within the embedded video frame is subject to Google /
          YouTube&apos;s Privacy Policy. childly restricts navigation so clicks
          inside Kids Mode do not open external YouTube feeds.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          4. Cookies &amp; Local Storage
        </h2>
        <p>
          We use strictly necessary HTTP-only cookies to keep your parent
          session signed in, enforce your Kids-Lock PIN, remember per-device
          test-day previews, and prevent the same Short from repeating back to
          back.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-stone-900">
          5. Account Deletion &amp; Data Requests
        </h2>
        <p>
          Parents can clear watch logs or remove trusted channels anytime in the
          Parent Dashboard, or request complete account deletion through our{" "}
          <Link href="/contact" className="font-bold text-amber-700 underline">
            Contact Support
          </Link>{" "}
          page (or email{" "}
          <span className="font-semibold text-stone-900">support@childly.in</span>
          ).
        </p>
      </section>
    </TrustPageShell>
  );
}
