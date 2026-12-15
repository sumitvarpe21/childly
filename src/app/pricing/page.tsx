import type { Metadata } from "next";
import { getLoggedInAccountFromCookies } from "@/lib/auth";
import { isRazorpayConfigured } from "@/lib/billing";
import { prisma } from "@/lib/prisma";
import { PricingClient } from "@/components/PricingClient";
import { TrustPageShell } from "@/components/TrustPageShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Family Plans & Pricing",
  description:
    "Simple, transparent pricing for childly. Start free today or upgrade to Family Pro with UPI and cards.",
  alternates: { canonical: "/pricing" },
};

export default async function PricingPage() {
  const account = await getLoggedInAccountFromCookies();
  let planTier = "FREE";

  if (account?.userId) {
    const user = await prisma.parentUser.findUnique({
      where: { id: account.userId },
      select: { planTier: true, planExpiresAt: true },
    });
    if (
      user?.planTier === "PRO" &&
      (!user.planExpiresAt || user.planExpiresAt.getTime() > Date.now())
    ) {
      planTier = "PRO";
    }
  }

  return (
    <TrustPageShell
      title="Simple Family Plans"
      subtitle="Start free today. Upgrade anytime with UPI, debit/credit cards, and a 7-day refund guarantee."
    >
      <PricingClient
        paymentsConfigured={isRazorpayConfigured()}
        isLoggedIn={Boolean(account?.userId)}
        currentPlanTier={planTier}
      />
    </TrustPageShell>
  );
}
