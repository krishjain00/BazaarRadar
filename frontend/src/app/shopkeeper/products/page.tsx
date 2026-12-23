import { Suspense } from "react";
import type { Metadata } from "next";

import ProductsPricingClient from "@/features/products/ProductsPricingClient";

export const metadata: Metadata = {
  title: "Products & Pricing | BazaarRadar Shopkeeper",
  description:
    "Manage selling prices, MRP, profit margins, local price comparisons, and storefront visibility for your BazaarRadar shop.",
};

export default function ShopkeeperProductsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-[#556259]">
          Loading products &amp; pricing...
        </div>
      }
    >
      <ProductsPricingClient />
    </Suspense>
  );
}