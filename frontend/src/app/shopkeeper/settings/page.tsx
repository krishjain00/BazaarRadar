import type { Metadata } from "next";

import ShopSettingsClient from "@/features/shops/ShopSettingsClient";

export const metadata: Metadata = {
  title: "Shop Settings | BazaarRadar Shopkeeper",
  description:
    "Manage your store profile, participation mode, storefront visibility controls, opening hours, and staff access.",
};

export default function ShopkeeperSettingsPage() {
  return <ShopSettingsClient />;
}