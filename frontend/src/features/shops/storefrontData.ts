import { MOCK_PRODUCTS, MOCK_SHOPS } from "@/features/discovery/mockData";
import type { DiscoveryProduct, DiscoveryShop } from "@/features/discovery/types";
import type { ShopCatalogItem, ShopStorefrontView } from "./storefrontTypes";

const SHOP_DESCRIPTIONS: Record<string, string> = {
  "krishna-kirana":
    "Trusted neighbourhood kirana for fresh staples, dairy, and daily essentials.",
  "sharma-dairy":
    "Fresh morning dairy, paneer, curd, and everyday breakfast essentials.",
  "gupta-tea-kirana":
    "Quality Assam tea blends, whole spices, and daily household groceries.",
  "aggarwal-general":
    "One-stop general store for groceries, personal care, and home supplies.",
  "jaipur-grocery-mart":
    "Full-range neighbourhood supermarket with competitive everyday pricing.",
  "bansal-provision":
    "Reliable provision store stocking cooking oils, grains, and cleaning supplies.",
  "mahaveer-supermart":
    "Modern departmental store offering snacks, personal care, and pantry staples.",
  "khandelwal-fresh":
    "Farm-fresh fruits, seasonal vegetables, and daily dairy picks.",
};

const KRISHNA_KIRANA_PRICE_OVERRIDES: Record<
  string,
  { price: number; mrp: number; availability: "in_stock" | "low_stock"; isBestLocalPrice: boolean }
> = {
  "basmati-rice-5kg": {
    price: 485,
    mrp: 540,
    availability: "in_stock",
    isBestLocalPrice: true,
  },
  "fresh-toned-milk-1l": {
    price: 55,
    mrp: 56,
    availability: "in_stock",
    isBestLocalPrice: false,
  },
  "whole-wheat-atta-5kg": {
    price: 218,
    mrp: 245,
    availability: "in_stock",
    isBestLocalPrice: false,
  },
  "refined-sunflower-oil-1l": {
    price: 140,
    mrp: 155,
    availability: "low_stock",
    isBestLocalPrice: false,
  },
  "premium-toor-dal-1kg": {
    price: 165,
    mrp: 185,
    availability: "in_stock",
    isBestLocalPrice: false,
  },
  "masala-tea-granules-500g": {
    price: 150,
    mrp: 165,
    availability: "in_stock",
    isBestLocalPrice: false,
  },
};

function computeMrp(product: DiscoveryProduct): number {
  return Math.ceil((product.maxPrice * 1.08) / 5) * 5;
}

function buildShopCatalog(shop: DiscoveryShop): ShopCatalogItem[] {
  const shopHash = shop.id
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);

  // Prioritize products matching shop's featured categories or nearestShopId
  const prioritized = [...MOCK_PRODUCTS].sort((a, b) => {
    const aDirect = a.nearestShopId === shop.id ? 2 : 0;
    const bDirect = b.nearestShopId === shop.id ? 2 : 0;
    const aFeat = shop.featuredCategories.includes(a.chipCategory) ? 1 : 0;
    const bFeat = shop.featuredCategories.includes(b.chipCategory) ? 1 : 0;
    return bDirect + bFeat - (aDirect + aFeat);
  });

  return prioritized.map((product, index) => {
    if (
      shop.id === "krishna-kirana" &&
      KRISHNA_KIRANA_PRICE_OVERRIDES[product.id]
    ) {
      const ov = KRISHNA_KIRANA_PRICE_OVERRIDES[product.id];
      return {
        productId: product.id,
        name: product.name,
        brand: product.brand,
        packSize: product.packSize,
        chipCategory: product.chipCategory,
        sidebarCategory: product.sidebarCategory,
        price: ov.price,
        mrp: ov.mrp,
        availability: ov.availability,
        isBestLocalPrice: ov.isBestLocalPrice,
        imageUrl: product.imageUrl,
        packAccent: product.packAccent,
        packLabel: product.packLabel,
      };
    }

    const spread = Math.max(0, product.maxPrice - product.minPrice);
    const offsetRatio = ((shopHash + index * 3) % 5) / 4;
    const computedPrice =
      product.nearestShopId === shop.id
        ? product.minPrice
        : Math.round(product.minPrice + spread * offsetRatio);

    return {
      productId: product.id,
      name: product.name,
      brand: product.brand,
      packSize: product.packSize,
      chipCategory: product.chipCategory,
      sidebarCategory: product.sidebarCategory,
      price: computedPrice,
      mrp: Math.max(computedPrice, computeMrp(product)),
      availability:
        index === 3 || product.availability === "low_stock"
          ? "low_stock"
          : "in_stock",
      isBestLocalPrice: computedPrice === product.minPrice,
      imageUrl: product.imageUrl,
      packAccent: product.packAccent,
      packLabel: product.packLabel,
    };
  });
}

export function getShopStorefrontById(
  shopId: string,
): ShopStorefrontView | null {
  const shop = MOCK_SHOPS.find((item) => item.id === shopId);
  if (!shop) return null;

  const digits = shop.phone.replace(/\D/g, "");

  return {
    id: shop.id,
    name: shop.name,
    category: shop.category,
    description:
      SHOP_DESCRIPTIONS[shop.id] ??
      `Trusted local ${shop.category.toLowerCase()} shop serving ${shop.area}.`,
    area: shop.area,
    areaShort: shop.area.split(",")[0].trim(),
    address: shop.address,
    distanceKm: shop.distanceKm,
    isOpen: shop.isOpen,
    timings: shop.timings,
    phone: shop.phone,
    whatsappDigits: digits,
    listedCount: shop.productCount,
    updatedLabel: "Prices updated today",
    featuredCategories: shop.featuredCategories,
    products: buildShopCatalog(shop),
  };
}