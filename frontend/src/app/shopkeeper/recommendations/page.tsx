import type { Metadata } from "next";

import RecommendationsClient from "@/features/recommendations/RecommendationsClient";

export const metadata: Metadata = {
  title: "Local Demand & Trends | BazaarRadar Shopkeeper",
  description:
    "Discover explainable stock recommendations, local product search trends, and neighborhood supply gaps for your shop.",
};

export default function ShopkeeperRecommendationsPage() {
  return <RecommendationsClient />;
}