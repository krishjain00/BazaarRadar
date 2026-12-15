import type { Metadata } from "next";

import SalesAnalyticsClient from "@/features/sales/SalesAnalyticsClient";

export const metadata: Metadata = {
  title: "Sales & Analytics | BazaarRadar Shopkeeper",
  description:
    "Track daily UPI and Cash revenue, log quick counter sales with automatic stock deduction, and view top-selling products.",
};

export default function ShopkeeperSalesPage() {
  return <SalesAnalyticsClient />;
}