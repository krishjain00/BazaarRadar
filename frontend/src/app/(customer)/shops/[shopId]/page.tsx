import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ShopStorefrontClient, {
  type StorefrontCategoryTab,
  type StorefrontProductMeta,
} from "@/features/shops/ShopStorefrontClient";
import { getShopStorefrontById } from "@/features/shops/storefrontData";
import type { ShopStorefrontView } from "@/features/shops/storefrontTypes";
import {
  fetchShopCategories,
  fetchShopProducts,
  resolveMediaUrl,
} from "@/lib/api/catalogue";
import { DEFAULT_LOCATION, isUuid } from "@/lib/api/location";
import { getNearbyShops } from "@/lib/api/shops";

type ShopPageProps = {
  params: Promise<{ shopId: string }>;
};

const BUSINESS_TYPE_LABELS: Record<string, string> = {
  clothing: "Clothing & Fashion",
  groceries: "Groceries & Kirana",
  electronics: "Electronics & Mobiles",
  footwear: "Footwear",
  bakery: "Bakery & Sweets",
  pharmacy: "Pharmacy & Wellness",
  home_decor: "Home & Kitchen",
  stationery: "Books & Stationery",
  general: "Local Store",
};

interface ResolvedStorefront {
  shop: ShopStorefrontView;
  customCategories?: StorefrontCategoryTab[];
  productMeta?: Record<string, StorefrontProductMeta>;
}

function toNum(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

async function resolveShopStorefront(
  shopId: string,
): Promise<ResolvedStorefront | null> {
  const mockMatch = getShopStorefrontById(shopId);
  if (mockMatch) return { shop: mockMatch };

  if (!isUuid(shopId)) return null;

  try {
    const [nearbyShops, shopCategories, shopProducts] = await Promise.all([
      getNearbyShops({
        lat: DEFAULT_LOCATION.lat,
        lng: DEFAULT_LOCATION.lng,
        radius_km: 25,
      }),
      fetchShopCategories(shopId).catch(() => []),
      fetchShopProducts(shopId).catch(() => []),
    ]);

    const shop = nearbyShops.find((s) => s.id === shopId);
    if (!shop) return null;

    const productMeta: Record<string, StorefrontProductMeta> = {};

    const products = shopProducts.map((prod) => {
      const activeVariants = prod.variants.filter((v) => v.is_active);
      const variantsForDisplay =
        activeVariants.length > 0 ? activeVariants : prod.variants;

      const minPrice = Math.round(
        toNum(prod.min_price ?? variantsForDisplay[0]?.price ?? 0),
      );
      const maxPrice = Math.round(toNum(prod.max_price ?? minPrice));
      const firstMrp = variantsForDisplay[0]?.mrp;
      const mrp =
        firstMrp != null
          ? Math.round(toNum(firstMrp))
          : minPrice;
      const totalStock = toNum(prod.total_stock);

      const nonDefaultLabels = variantsForDisplay
        .map((v) => v.variant_label)
        .filter((lbl) => lbl && lbl !== "Standard");

      productMeta[prod.id] = {
        categoryId: prod.category_id,
        categoryName: prod.category_name,
        maxPrice,
        totalStock,
        variants: variantsForDisplay.map((v) => ({
          id: v.id,
          label: v.variant_label,
          price: Math.round(toNum(v.price)),
          mrp: v.mrp != null ? Math.round(toNum(v.mrp)) : null,
          inStock: toNum(v.stock_quantity) > 0,
        })),
      };

      const imageUrl = resolveMediaUrl(prod.primary_image_url) ?? undefined;

      return {
        productId: prod.id,
        name: prod.name,
        brand: prod.brand ?? shop.name,
        packSize:
          nonDefaultLabels.length > 0
            ? nonDefaultLabels.slice(0, 3).join(" / ")
            : "Standard",
        chipCategory: "Groceries" as const,
        sidebarCategory: prod.category_name ?? "General",
        price: minPrice,
        mrp: Math.max(minPrice, mrp),
        availability:
          totalStock > 5 ? ("in_stock" as const) : ("low_stock" as const),
        isBestLocalPrice: false,
        packAccent: "#067134",
        packLabel: prod.name,
        imageUrl,
      };
    });

    const customCategories: StorefrontCategoryTab[] = shopCategories.map(
      (cat) => ({
        id: cat.id,
        name: cat.name,
        count: cat.product_count,
      }),
    );

    const bTypeKey = (shop.business_type ?? "general").toLowerCase();
    const categoryLabel = BUSINESS_TYPE_LABELS[bTypeKey] ?? "Local Store";

    return {
      shop: {
        id: shop.id,
        name: shop.name,
        category: categoryLabel,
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
        updatedLabel: "Live inventory",
        featuredCategories: customCategories.slice(0, 4).map((c) => c.name),
        products,
      },
      customCategories,
      productMeta,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: ShopPageProps): Promise<Metadata> {
  const { shopId } = await params;
  const resolved = await resolveShopStorefront(shopId);

  if (!resolved) {
    return {
      title: "Shop Not Found | BazaarRadar",
    };
  }

  const { shop } = resolved;

  return {
    title: `${shop.name} (${shop.areaShort}) | BazaarRadar`,
    description: `Browse ${shop.listedCount} products, live stock status, and local prices at ${shop.name}, ${shop.address}.`,
  };
}

export default async function ShopStorefrontPage({ params }: ShopPageProps) {
  const { shopId } = await params;
  const resolved = await resolveShopStorefront(shopId);

  if (!resolved) {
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

  return (
    <ShopStorefrontClient
      shop={resolved.shop}
      customCategories={resolved.customCategories}
      productMeta={resolved.productMeta}
    />
  );
}