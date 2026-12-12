import type { Metadata } from "next";
import { Mail, Clock } from "lucide-react";
import { ContactFormClient } from "@/components/ContactFormClient";
import { TrustPageShell } from "@/components/TrustPageShell";

export const metadata: Metadata = {
  title: "Contact & Parent Support",
  description:
    "Reach the childly parent support team, share family feedback, or request account assistance.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const params = await searchParams;
  const defaultTopic = params?.topic === "review" ? "REVIEW" : "SUPPORT";

  return (
    <TrustPageShell
      title="Contact & Parent Support"
      subtitle="Need help setting up trusted channels, PIN lock, or sharing parent feedback? Message us directly below."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
            <Mail className="h-4 w-4 text-amber-600" />
            Support Email
          </p>
          <p className="mt-1 text-sm font-extrabold text-stone-900">
            support@childly.in
          </p>
          <p className="mt-0.5 text-xs text-stone-600">
            Or submit the direct support form below—messages go straight to our
            team.
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <p className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
            <Clock className="h-4 w-4 text-emerald-600" />
            Response Time
          </p>
          <p className="mt-1 text-sm font-extrabold text-stone-900">
            Within 24 hours
          </p>
          <p className="mt-0.5 text-xs text-stone-600">
            Priority support for parent account recovery and safety reports.
          </p>
        </div>
      </div>

      <div className="pt-2">
        <ContactFormClient defaultTopic={defaultTopic} />
      </div>
    </TrustPageShell>
  );
}
