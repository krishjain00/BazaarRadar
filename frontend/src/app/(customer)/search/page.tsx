import { Suspense } from "react";
import type { Metadata } from "next";

import ExploreClient from "@/features/discovery/ExploreClient";

export const metadata: Metadata = {
  title: "Explore Nearby Products | BazaarRadar",
  description:
    "Search local products, compare prices across nearby shops, and check live stock availability.",
};

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1140px] px-5 py-16 text-center text-sm text-[#556259]">
          Loading nearby products...
        </div>
      }
    >
      <ExploreClient />
    </Suspense>
  );
}