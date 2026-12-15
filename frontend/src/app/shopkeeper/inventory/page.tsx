import type { Metadata } from "next";

import InventoryClient from "@/features/inventory/InventoryClient";

export const metadata: Metadata = {
  title: "Inventory & Stock | BazaarRadar Shopkeeper",
  description:
    "Manage store stock levels, minimum thresholds, quick add/remove/correct updates, and recent stock movements.",
};

export default function ShopkeeperInventoryPage() {
  return <InventoryClient />;
}