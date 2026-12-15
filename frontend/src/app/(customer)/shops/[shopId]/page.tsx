import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ShopStorefrontClient from "@/features/shops/ShopStorefrontClient";
import { getShopStorefrontById } from "@/features/shops/storefrontData";

type ShopPageProps = {
  params: Promise<{ shopId: string }>;
};

export async function generateMetadata({
  params,
}: ShopPageProps): Promise<Metadata> {
  const { shopId } = await params;
  const shop = getShopStorefrontById(shopId);

  if (!shop) {
    return {
      title: "Shop Not Found | BazaarRadar",
    };
  }

  return {
    title: `${shop.name} (${shop.areaShort}) | BazaarRadar`,
    description: `Browse ${shop.listedCount} products, live stock status, and local prices at ${shop.name}, ${shop.address}.`,
  };
}

export default async function ShopStorefrontPage({ params }: ShopPageProps) {
  const { shopId } = await params;
  const shop = getShopStorefrontById(shopId);

  if (!shop) {
    return (
      <main className="mx-auto max-w-[1140px] px-5 py-20 text-center sm:px-8">
        <h1 className="text-[26px] font-extrabold text-[#0c130f]">
          Shop not found
        </h1>
        <p className="mt-2 text-[14.5px] text-[#556259]">
          This shop may have closed or moved outside your selected area.
        </p>
        <Link
          href="/search?type=shops"
          className="mt-6 inline-flex items-center gap-2 rounded-[10px] bg-[#067134] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
        >
          <ArrowLeft size={16} />
          Back to Nearby Shops
        </Link>
      </main>
    );
  }

  return <ShopStorefrontClient shop={shop} />;
}