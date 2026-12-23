import type { Metadata } from "next";

import AdminDashboardClient from "@/features/admin/AdminDashboardClient";

export const metadata: Metadata = {
  title: "Admin Dashboard | BazaarRadar",
  description:
    "Manage shop verifications, moderate shared catalogue SKUs, and monitor platform health across BazaarRadar.",
};

export default function AdminDashboardPage() {
  return <AdminDashboardClient />;
}