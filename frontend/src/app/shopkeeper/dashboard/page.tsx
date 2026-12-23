import type { Metadata } from "next";

import ShopkeeperDashboardClient from "@/features/shops/ShopkeeperDashboardClient";

export const metadata: Metadata = {
  title: "Shopkeeper Dashboard | BazaarRadar",
  description:
    "Monitor local demand, manage store stock, and reply to nearby customer inquiries from your BazaarRadar Shopkeeper Center.",
};

export default function ShopkeeperDashboardPage() {
  return <ShopkeeperDashboardClient />;
}