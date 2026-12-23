import {
  fetchBusinessTypes,
  type BusinessTypeItem,
} from "@/lib/api/catalogue";
import { getNearbyOffers, type NearbyProductOffer } from "@/lib/api/discovery";
import { DEFAULT_LOCATION } from "@/lib/api/location";
import { getNearbyShops, type NearbyShopResponse } from "@/lib/api/shops";
import {
  CATEGORY_LIST,
  getCategoryPageData,
  normalizeSlug,
} from "./categoryData";
import type {
  CategoryIconName,
  CategoryMeta,
  CategoryPageData,
  CategoryProductItem,
  CategoryShopSummary,
} from "./types";

type LiveOffer = NearbyProductOffer & {
  business_type?: string;
  category_name?: string | null;
  variant_label?: string;
  primary_image_url?: string | null;
};

type LiveShop = NearbyShopResponse & {
  business_type?: string;
};

function inferIcon(name: string): CategoryIconName {
  const text = name.toLowerCase();
  if (text.includes("dairy") || text.includes("milk")) return "milk";
  if (text.includes("fruit") || text.includes("veg")) return "apple";
  if (
    text.includes("snack") ||
    text.includes("bakery") ||
    text.includes("sweet")
  ) {
    return "cookie";
  }
  if (
    text.includes("personal") ||
    text.includes("care") ||
    text.includes("beauty") ||
    text.includes("cloth") ||
    text.includes("fashion")
  ) {
    return "sparkles";
  }
  if (
    text.includes("household") ||
    text.includes("clean") ||
    text.includes("home")
  ) {
    return "home";
  }
  return "basket";
}

function getPackAccent(icon: CategoryIconName): string {
  switch (icon) {
    case "milk":
      return "#1d6fb8";
    case "apple":
      return "#15803d";
    case "cookie":
      return "#c2410c";
    case "sparkles":
      return "#0f766e";
    case "home":
      return "#047857";
    default:
      return "#067134";
  }
}

function slugifyRaw(raw: string): string {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }

  return decoded
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function canonicalSlug(raw: string): string {
  const slug = slugifyRaw(raw);
  if (slug === "fruits-vegetables" || slug === "fruits-veg") {
    return "fruits-and-vegetables";
  }
  return slug;
}

function buildAllCategories(businessTypes: BusinessTypeItem[]): CategoryMeta[] {
  const presetBySlug = new Map<string, CategoryMeta>(
    CATEGORY_LIST.map((preset) => [preset.slug, preset]),
  );
  const seen = new Set<string>();
  const merged: CategoryMeta[] = [];

  for (const bt of businessTypes) {
    const slug = canonicalSlug(bt.slug || bt.label);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);

    const preset = presetBySlug.get(slug);
    if (preset) {
      merged.push(preset);
    } else {
      merged.push({
        slug,
        name: bt.label.trim(),
        description: `Browse ${bt.label.trim().toLowerCase()} products and live stock from local shops in ${DEFAULT_LOCATION.label}.`,
        icon: inferIcon(bt.label),
        subcategories: [],
      });
    }
  }

  for (const preset of CATEGORY_LIST) {
    if (!seen.has(preset.slug)) {
      seen.add(preset.slug);
      merged.push(preset);
    }
  }

  return merged;
}

export async function resolveCategoryPageData(rawSlug: string): Promise<{
  data: CategoryPageData | null;
  allCategories: CategoryMeta[];
}> {
  const [businessTypes, nearbyOffersRaw, nearbyShopsRaw] = await Promise.all([
    fetchBusinessTypes().catch(() => [] as BusinessTypeItem[]),
    getNearbyOffers({
      lat: DEFAULT_LOCATION.lat,
      lng: DEFAULT_LOCATION.lng,
      radius_km: 25,
    }).catch(() => [] as NearbyProductOffer[]),
    getNearbyShops({
      lat: DEFAULT_LOCATION.lat,
      lng: DEFAULT_LOCATION.lng,
      radius_km: 25,
    }).catch(() => [] as NearbyShopResponse[]),
  ]);

  const nearbyOffers = nearbyOffersRaw as LiveOffer[];
  const nearbyShops = nearbyShopsRaw as LiveShop[];

  const allCategories = buildAllCategories(businessTypes);
  const requestedRaw = canonicalSlug(rawSlug);
  const requestedNorm = normalizeSlug(rawSlug);
  const category =
    allCategories.find((cat) => cat.slug === requestedRaw) ??
    allCategories.find((cat) => cat.slug === requestedNorm);

  if (!category) {
    return { data: null, allCategories };
  }

  const shopById = new Map<string, LiveShop>(nearbyShops.map((s) => [s.id, s]));
  const offersByProduct = new Map<string, LiveOffer[]>();
  const shopMatchCounts = new Map<string, number>();

  for (const offer of nearbyOffers) {
    const shop = shopById.get(offer.shop_id);
    const offerTypeSlug = canonicalSlug(
      offer.business_type ?? shop?.business_type ?? "",
    );
    const offerCatSlug = canonicalSlug(offer.category_name ?? "");

    const matchesCategory =
      offerTypeSlug === category.slug ||
      offerCatSlug === category.slug ||
      (category.slug === "general" && offerTypeSlug === "general");

    if (!matchesCategory) continue;

    const list = offersByProduct.get(offer.product_id) ?? [];
    list.push(offer);
    offersByProduct.set(offer.product_id, list);
  }

  const packAccent = getPackAccent(category.icon);
  const liveProducts: CategoryProductItem[] = [];
  const discoveredSubcats = new Set<string>(category.subcategories);

  for (const [productId, group] of offersByProduct.entries()) {
    if (group.length === 0) continue;

    const prices = group
      .map((o) => Number(o.selling_price ?? 0))
      .filter((p) => Number.isFinite(p) && p > 0);
    const minPrice = prices.length > 0 ? Math.round(Math.min(...prices)) : 0;
    const maxPrice =
      prices.length > 0 ? Math.round(Math.max(...prices)) : minPrice;
    const mrp = minPrice > 0 ? Math.ceil((maxPrice * 1.08) / 5) * 5 : 0;

    const nearest = [...group].sort(
      (a, b) => a.distance_meters - b.distance_meters,
    )[0];
    const nearestShop = shopById.get(nearest.shop_id);
    const stateLabel = nearestShop?.state ?? "Rajasthan";

    const uniqueShopIds = new Set<string>();
    for (const offer of group) {
      uniqueShopIds.add(offer.shop_id);
    }
    for (const shopId of uniqueShopIds) {
      shopMatchCounts.set(shopId, (shopMatchCounts.get(shopId) ?? 0) + 1);
    }

    const subcat =
      nearest.category_name?.trim() ||
      category.subcategories[0] ||
      category.name;
    discoveredSubcats.add(subcat);

    const variantSummary =
      group.length > 1
        ? `${group.length} variants`
        : (nearest.variant_label ?? nearest.variant_name ?? "Standard");

    liveProducts.push({
      id: productId,
      name: nearest.product_name,
      brand: nearest.brand ?? "Local Store",
      packSize: variantSummary,
      sidebarCategory: category.name,
      subcategory: subcat,
      minPrice,
      maxPrice,
      mrp,
      shopCount: uniqueShopIds.size,
      availability: group.some((o) => o.in_stock) ? "in_stock" : "low_stock",
      nearestShopId: nearest.shop_id,
      nearestShopName: nearest.shop_name,
      nearestDistanceKm: Number((nearest.distance_meters / 1000).toFixed(1)),
      area: `${nearest.city ?? "Jaipur"}, ${stateLabel}`,
      packAccent,
      packLabel: nearest.product_name,
    });
  }

  // Include nearby shops whose business_type matches even if they have 0 offers yet
  for (const shop of nearbyShops) {
    if (
      canonicalSlug(shop.business_type ?? "") === category.slug &&
      !shopMatchCounts.has(shop.id)
    ) {
      shopMatchCounts.set(shop.id, 0);
    }
  }

  const liveShops: CategoryShopSummary[] = [];
  for (const [shopId, matchedCount] of shopMatchCounts.entries()) {
    const shop = shopById.get(shopId);
    const fallbackOffer = nearbyOffers.find((o) => o.shop_id === shopId);
    if (!shop && !fallbackOffer) continue;

    const city = shop?.city ?? fallbackOffer?.city ?? "Jaipur";
    const state = shop?.state ?? "Rajasthan";
    const statusUpper = (shop?.status ?? "ACTIVE").toUpperCase();

    liveShops.push({
      id: shopId,
      name: shop?.name ?? fallbackOffer?.shop_name ?? "Local Shop",
      addressShort: shop?.address_line ?? city,
      distanceKm: Number(
        (
          (shop?.distance_meters ?? fallbackOffer?.distance_meters ?? 0) / 1000
        ).toFixed(1),
      ),
      productCount: matchedCount,
      isOpen: statusUpper === "ACTIVE" || statusUpper === "APPROVED",
      area: `${city}, ${state}`,
    });
  }

  liveShops.sort((a, b) => {
    if (b.productCount !== a.productCount) {
      return b.productCount - a.productCount;
    }
    return a.distanceKm - b.distanceKm;
  });

  const mockData = CATEGORY_LIST.some((c) => c.slug === category.slug)
    ? getCategoryPageData(category.slug)
    : null;
  const liveProductIds = new Set(liveProducts.map((p) => p.id));
  const liveShopIds = new Set(liveShops.map((s) => s.id));

  const products = [
    ...liveProducts,
    ...(mockData?.products ?? []).filter((p) => !liveProductIds.has(p.id)),
  ];
  const shops = [
    ...liveShops,
    ...(mockData?.shops ?? []).filter((s) => !liveShopIds.has(s.id)),
  ];

  const areaSet = new Set<string>([DEFAULT_LOCATION.label]);
  for (const p of products) areaSet.add(p.area);
  for (const s of shops) areaSet.add(s.area);

  const enrichedCategory: CategoryMeta = {
    ...category,
    subcategories: Array.from(discoveredSubcats),
  };

  return {
    data: {
      category: enrichedCategory,
      allCategories,
      products,
      shops,
      availableAreas: Array.from(areaSet),
    },
    allCategories,
  };
}