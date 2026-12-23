import {
  getCatalogueProducts,
  getCategories,
  type CategoryResponse,
  type ProductResponse,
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

type OfferList = NearbyProductOffer[];
type OffersByProduct = Map<string, OfferList>;
type ProductById = Map<string, ProductResponse>;
type ShopById = Map<string, NearbyShopResponse>;
type ShopCounts = Map<string, number>;
type StringSet = Set<string>;
type PresetBySlug = Map<string, CategoryMeta>;

function inferIcon(name: string): CategoryIconName {
  const text = name.toLowerCase();
  if (text.includes("dairy") || text.includes("milk")) return "milk";
  if (text.includes("fruit") || text.includes("veg")) return "apple";
  if (text.includes("snack") || text.includes("bakery") || text.includes("sweet")) {
    return "cookie";
  }
  if (text.includes("personal") || text.includes("care") || text.includes("beauty")) {
    return "sparkles";
  }
  if (text.includes("household") || text.includes("clean") || text.includes("home")) {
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

function inferLiveSubcategory(
  productName: string,
  category: CategoryMeta,
): string {
  const text = productName.toLowerCase();

  if (category.slug === "groceries") {
    if (text.includes("oil") || text.includes("ghee")) return "Cooking Oils";
    if (text.includes("dal") || text.includes("pulse") || text.includes("chana")) {
      return "Pulses & Dal";
    }
    if (text.includes("tea") || text.includes("coffee") || text.includes("juice")) {
      return "Tea & Beverages";
    }
    return "Staples & Grains";
  }

  if (category.slug === "dairy") {
    if (text.includes("paneer") || text.includes("curd") || text.includes("dahi")) {
      return "Paneer & Curd";
    }
    if (text.includes("butter") || text.includes("cheese")) {
      return "Butter & Cheese";
    }
    return "Fresh Milk";
  }

  if (category.slug === "fruits-and-vegetables") {
    if (
      text.includes("apple") ||
      text.includes("banana") ||
      text.includes("mango") ||
      text.includes("fruit")
    ) {
      return "Seasonal Fruits";
    }
    if (text.includes("coriander") || text.includes("spinach") || text.includes("mint")) {
      return "Herbs & Greens";
    }
    return "Fresh Vegetables";
  }

  if (category.slug === "snacks") {
    if (text.includes("noodle") || text.includes("maggi") || text.includes("pasta")) {
      return "Noodles & Pasta";
    }
    if (text.includes("biscuit") || text.includes("cookie") || text.includes("chocolate")) {
      return "Biscuits & Sweets";
    }
    return "Namkeen & Bhujia";
  }

  if (category.slug === "personal-care") {
    if (text.includes("paste") || text.includes("brush") || text.includes("colgate")) {
      return "Oral Care";
    }
    if (text.includes("shampoo") || text.includes("cream") || text.includes("lotion")) {
      return "Hair & Skin";
    }
    return "Bath & Body";
  }

  if (category.slug === "household") {
    if (text.includes("dish")) return "Dishwash & Kitchen";
    if (text.includes("detergent") || text.includes("surf") || text.includes("wash")) {
      return "Laundry Care";
    }
    if (text.includes("floor") || text.includes("cleaner")) {
      return "Surface Cleaners";
    }
    return "Dishwash & Kitchen";
  }

  return category.subcategories[0] ?? category.name;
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

function canonicalDbSlug(raw: string): string {
  const slug = slugifyRaw(raw);
  if (slug === "fruits-vegetables" || slug === "fruits-veg") {
    return "fruits-and-vegetables";
  }
  return slug;
}

function buildAllCategories(backendCategories: CategoryResponse[]): CategoryMeta[] {
  const presetBySlug: PresetBySlug = new Map(
    CATEGORY_LIST.map((preset) => [preset.slug, preset]),
  );
  const seenSlugs: StringSet = new Set();
  const merged: CategoryMeta[] = [];

  for (const cat of backendCategories) {
    if (!cat.is_active) continue;
    const slug = canonicalDbSlug(cat.slug || cat.name);
    if (!slug || seenSlugs.has(slug)) continue;

    seenSlugs.add(slug);
    const preset = presetBySlug.get(slug);
    if (preset) {
      merged.push(preset);
    } else {
      merged.push({
        slug,
        name: cat.name.trim(),
        description: `Compare ${cat.name.trim().toLowerCase()} products and live stock across local shops in ${DEFAULT_LOCATION.label}.`,
        icon: inferIcon(cat.name),
        subcategories: [],
      });
    }
  }

  for (const preset of CATEGORY_LIST) {
    if (!seenSlugs.has(preset.slug)) {
      seenSlugs.add(preset.slug);
      merged.push(preset);
    }
  }

  return merged;
}

export async function resolveCategoryPageData(rawSlug: string): Promise<{
  data: CategoryPageData | null;
  allCategories: CategoryMeta[];
}> {
  const [backendCategories, catalogueProducts, nearbyOffers, nearbyShops] =
    await Promise.all([
      getCategories().catch(() => [] as CategoryResponse[]),
      getCatalogueProducts().catch(() => [] as ProductResponse[]),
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

  const allCategories = buildAllCategories(backendCategories);
  const requestedRaw = canonicalDbSlug(rawSlug);
  const requestedNorm = normalizeSlug(rawSlug);
  const category =
    allCategories.find((cat) => cat.slug === requestedRaw) ??
    allCategories.find((cat) => cat.slug === requestedNorm);

  if (!category) {
    return { data: null, allCategories };
  }

  // Match requested category + its direct active child categories in DB
  const matchedCategoryIds: StringSet = new Set();
  const activeBackendCats = backendCategories.filter((c) => c.is_active);

  for (const cat of activeBackendCats) {
    const catCanonical = canonicalDbSlug(cat.slug || cat.name);
    if (catCanonical === category.slug) {
      matchedCategoryIds.add(cat.id);
    }
  }

  for (const cat of activeBackendCats) {
    if (cat.parent_category_id && matchedCategoryIds.has(cat.parent_category_id)) {
      matchedCategoryIds.add(cat.id);
    }
  }

  const productById: ProductById = new Map();
  for (const prod of catalogueProducts) {
    if (prod.is_active && matchedCategoryIds.has(prod.category_id)) {
      productById.set(prod.id, prod);
    }
  }

  const shopById: ShopById = new Map(nearbyShops.map((s) => [s.id, s]));
  const offersByProduct: OffersByProduct = new Map();
  const shopMatchCounts: ShopCounts = new Map();

  for (const offer of nearbyOffers) {
    if (!productById.has(offer.product_id)) continue;
    const list = offersByProduct.get(offer.product_id) ?? [];
    list.push(offer);
    offersByProduct.set(offer.product_id, list);
  }

  const packAccent = getPackAccent(category.icon);
  const liveProducts: CategoryProductItem[] = [];

  for (const [productId, group] of offersByProduct.entries()) {
    const prod = productById.get(productId);
    if (!prod || group.length === 0) continue;

    const prices = group
      .map((o) => Number(o.selling_price ?? 0))
      .filter((p) => Number.isFinite(p) && p > 0);
    const minPrice = prices.length > 0 ? Math.round(Math.min(...prices)) : 0;
    const maxPrice = prices.length > 0 ? Math.round(Math.max(...prices)) : minPrice;
    const mrp = minPrice > 0 ? Math.ceil((maxPrice * 1.08) / 5) * 5 : 0;

    const nearest = [...group].sort(
      (a, b) => a.distance_meters - b.distance_meters,
    )[0];
    const nearestShop = shopById.get(nearest.shop_id);
    const stateLabel = nearestShop?.state ?? "Rajasthan";

    const uniqueShopIds: StringSet = new Set();
    for (const offer of group) {
      uniqueShopIds.add(offer.shop_id);
    }
    for (const shopId of uniqueShopIds) {
      shopMatchCounts.set(shopId, (shopMatchCounts.get(shopId) ?? 0) + 1);
    }

    liveProducts.push({
      id: productId,
      name: prod.name,
      brand: prod.brand ?? "Local Brand",
      packSize:
        nearest.variant_name ??
        prod.default_variant?.variant_name ??
        prod.base_unit ??
        "1 unit",
      sidebarCategory: category.name,
      subcategory: inferLiveSubcategory(prod.name, category),
      minPrice,
      maxPrice,
      mrp,
      shopCount: uniqueShopIds.size,
      availability: group.some((o) => o.in_stock) ? "in_stock" : "low_stock",
      nearestShopId: nearest.shop_id,
      nearestShopName: nearest.shop_name,
      nearestDistanceKm: Number((nearest.distance_meters / 1000).toFixed(1)),
      area: `${nearest.city}, ${stateLabel}`,
      packAccent,
      packLabel: prod.name,
    });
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
        ((shop?.distance_meters ?? fallbackOffer?.distance_meters ?? 0) / 1000).toFixed(1),
      ),
      productCount: matchedCount,
      isOpen: statusUpper === "ACTIVE" || statusUpper === "APPROVED",
      area: `${city}, ${state}`,
    });
  }

  liveShops.sort((a, b) => {
    if (b.productCount !== a.productCount) return b.productCount - a.productCount;
    return a.distanceKm - b.distanceKm;
  });

  // Merge with mock preset data if available
  const mockData = CATEGORY_LIST.some((c) => c.slug === category.slug)
    ? getCategoryPageData(category.slug)
    : null;
  const liveProductIds: StringSet = new Set(liveProducts.map((p) => p.id));
  const liveShopIds: StringSet = new Set(liveShops.map((s) => s.id));

  const products = [
    ...liveProducts,
    ...(mockData?.products ?? []).filter((p) => !liveProductIds.has(p.id)),
  ];
  const shops = [
    ...liveShops,
    ...(mockData?.shops ?? []).filter((s) => !liveShopIds.has(s.id)),
  ];

  const areaSet: StringSet = new Set([DEFAULT_LOCATION.label]);
  for (const p of products) areaSet.add(p.area);
  for (const s of shops) areaSet.add(s.area);

  return {
    data: {
      category,
      allCategories,
      products,
      shops,
      availableAreas: Array.from(areaSet),
    },
    allCategories,
  };
}