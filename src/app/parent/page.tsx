import type { Metadata } from "next";
import { ParentDashboardView } from "@/components/ParentDashboardView";

export const metadata: Metadata = {
  title: "Parent Hub — Weekly Schedule & Filters",
  description:
    "Sign in to manage childly's 7-day character curriculum, language filters, and blocklist rules.",
  alternates: {
    canonical: "/parent",
  },
};

export default function ParentPage() {
  return <ParentDashboardView />;
}
