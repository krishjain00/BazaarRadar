import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ShopStorefrontClient from "@/features/shops/ShopStorefrontClient";
import { getShopStorefrontById } from "@/features/shops/storefrontData";
import type { ShopStorefrontView } from "@/features/shops/storefrontTypes";
import { getNearbyOffers } from "@/lib/api/discovery";
import { DEFAULT_LOCATION, isUuid } from "@/lib/api/location";
import { getNearbyShops } from "@/lib/api/shops";

type ShopPageProps = {
  params: Promise<{ shopId: string }>;
};

async function resolveShopStorefront(
  shopId: string,
): Promise<ShopStorefrontView | null> {
  const mockMatch = getShopStorefrontById(shopId);
  if (mockMatch) return mockMatch;

  if (!isUuid(shopId)) return null;

  try {
    const [nearbyShops, nearbyOffers] = await Promise.all([
      getNearbyShops({
        lat: DEFAULT_LOCATION.lat,
        lng: DEFAULT_LOCATION.lng,
        radius_km: 25,
      }),
      getNearbyOffers({
        lat: DEFAULT_LOCATION.lat,
        lng: DEFAULT_LOCATION.lng,
        radius_km: 25,
      }).catch(() => []),
    ]);

    const shop = nearbyShops.find((s) => s.id === shopId);
    if (!shop) return null;

    const shopOffers = nearbyOffers.filter((o) => o.shop_id === shopId);
    const products = shopOffers.map((o) => {
      const price = Math.round(Number(o.selling_price ?? 0));
      return {
        productId: o.product_id,
        name: o.product_name,
        brand: o.brand ?? "Local Brand",
        packSize: o.variant_name ?? o.base_unit ?? "1 unit",
        chipCategory: "Groceries" as const,
        sidebarCategory: "Staples & Grains",
        price,
        mrp: Math.ceil((price * 1.08) / 5) * 5,
        availability: o.in_stock ? ("in_stock" as const) : ("low_stock" as const),
        isBestLocalPrice: true,
        packAccent: "#067134",
        packLabel: o.product_name,
      };
    });

    return {
      id: shop.id,
      name: shop.name,
      category: "Local Store",
      description:
        shop.description ??
        `Trusted local store serving ${shop.city}, ${shop.state}.`,
      area: `${shop.city}, ${shop.state}`,
      areaShort: shop.city,
      address: `${shop.address_line}, ${shop.city}`,
      distanceKm: Number((shop.distance_meters / 1000).toFixed(1)),
      isOpen: shop.status === "ACTIVE" || shop.status === "APPROVED",
      timings: "8:00 AM – 9:30 PM",
      phone: shop.phone,
      whatsappDigits: (shop.whatsapp_number ?? shop.phone).replace(/\D/g, ""),
      listedCount: products.length,
      updatedLabel: "Prices updated today",
      featuredCategories: ["Groceries", "Dairy", "Household"],
      products,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: ShopPageProps): Promise<Metadata> {
  const { shopId } = await params;
  const shop = await resolveShopStorefront(shopId);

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
  const shop = await resolveShopStorefront(shopId);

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