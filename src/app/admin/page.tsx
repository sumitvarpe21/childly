import type { Metadata } from "next";
import { AdminDashboardView } from "@/components/AdminDashboardView";

export const metadata: Metadata = {
  title: "Admin Panel — childly",
  description: "Owner administration console for childly.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminPage() {
  return <AdminDashboardView />;
}
