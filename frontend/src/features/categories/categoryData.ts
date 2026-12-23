import { MOCK_PRODUCTS, MOCK_SHOPS } from "@/features/discovery/mockData";
import type { DiscoveryProduct } from "@/features/discovery/types";
import type {
  CategoryMeta,
  CategoryPageData,
  CategoryProductItem,
  CategoryShopSummary,
} from "./types";

export const CATEGORY_LIST: CategoryMeta[] = [
  {
    slug: "groceries",
    name: "Groceries",
    description:
      "Compare everyday staples, grains, cooking oils, dals, and tea across local shops in Malviya Nagar, Jaipur.",
    icon: "basket",
    subcategories: [
      "Staples & Grains",
      "Cooking Oils",
      "Pulses & Dal",
      "Tea & Beverages",
    ],
  },
  {
    slug: "dairy",
    name: "Dairy",
    description:
      "Check fresh morning milk, paneer, curd, butter, and breakfast essentials stocked at neighbourhood dairies.",
    icon: "milk",
    subcategories: ["Fresh Milk", "Paneer & Curd", "Butter & Cheese"],
  },
  {
    slug: "fruits-and-vegetables",
    name: "Fruits & Vegetables",
    description:
      "Browse daily fresh seasonal fruits, leafy greens, and kitchen vegetables from trusted nearby stores.",
    icon: "apple",
    subcategories: ["Fresh Vegetables", "Seasonal Fruits", "Herbs & Greens"],
  },
  {
    slug: "snacks",
    name: "Snacks",
    description:
      "Discover namkeen, biscuits, instant noodles, and evening snacks with live local prices nearby.",
    icon: "cookie",
    subcategories: ["Namkeen & Bhujia", "Noodles & Pasta", "Biscuits & Sweets"],
  },
  {
    slug: "personal-care",
    name: "Personal Care",
    description:
      "Compare soaps, oral care, shampoos, and everyday grooming products across local general stores.",
    icon: "sparkles",
    subcategories: ["Bath & Body", "Oral Care", "Hair & Skin"],
  },
  {
    slug: "household",
    name: "Household",
    description:
      "Find detergents, dishwash gels, cleaners, and home utility essentials available around your locality.",
    icon: "home",
    subcategories: ["Dishwash & Kitchen", "Laundry Care", "Surface Cleaners"],
  },
];

const SLUG_ALIASES: Record<string, string> = {
  "fruits-vegetables": "fruits-and-vegetables",
  "fruits-veg": "fruits-and-vegetables",
  "staples-and-grains": "groceries",
  "staples-grains": "groceries",
  beverages: "groceries",
  "dairy-and-breakfast": "dairy",
  "snacks-and-sweets": "snacks",
  "household-needs": "household",
};

export function normalizeSlug(raw: string): string {
  const cleaned = decodeURIComponent(raw)
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return SLUG_ALIASES[cleaned] ?? cleaned;
}

function computeMrp(product: DiscoveryProduct): number {
  return Math.ceil((product.maxPrice * 1.08) / 5) * 5;
}

function inferSubcategory(
  product: DiscoveryProduct,
  category: CategoryMeta,
): string {
  const text =
    `${product.name} ${product.sidebarCategory}`.toLowerCase();

  if (category.slug === "groceries") {
    if (text.includes("oil") || text.includes("ghee")) return "Cooking Oils";
    if (text.includes("dal") || text.includes("pulse") || text.includes("chana")) {
      return "Pulses & Dal";
    }
    if (text.includes("tea") || text.includes("coffee") || text.includes("beverage")) {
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
    if (text.includes("detergent") || text.includes("surf") || text.includes("wash")) {
      if (text.includes("dish")) return "Dishwash & Kitchen";
      return "Laundry Care";
    }
    if (text.includes("floor") || text.includes("cleaner")) {
      return "Surface Cleaners";
    }
    return "Dishwash & Kitchen";
  }

  return category.subcategories[0] ?? product.sidebarCategory;
}

export function getCategoryPageData(
  rawSlug: string,
): CategoryPageData | null {
  const normalized = normalizeSlug(rawSlug);
  const category = CATEGORY_LIST.find((cat) => cat.slug === normalized);
  if (!category) return null;

  const matchingProducts = MOCK_PRODUCTS.filter(
    (product) => product.chipCategory === category.name,
  );

  const products: CategoryProductItem[] = matchingProducts.map((product) => {
    const nearestShop =
      MOCK_SHOPS.find((s) => s.id === product.nearestShopId) ?? MOCK_SHOPS[0];

    return {
      id: product.id,
      name: product.name,
      brand: product.brand,
      packSize: product.packSize,
      sidebarCategory: product.sidebarCategory,
      subcategory: inferSubcategory(product, category),
      minPrice: product.minPrice,
      maxPrice: product.maxPrice,
      mrp: computeMrp(product),
      shopCount: product.shopCount,
      availability: product.availability,
      nearestShopId: nearestShop.id,
      nearestShopName: nearestShop.name,
      nearestDistanceKm: nearestShop.distanceKm,
      area: product.area,
      imageUrl: product.imageUrl,
      packAccent: product.packAccent,
      packLabel: product.packLabel,
    };
  });

  const matchingShops = MOCK_SHOPS.filter((shop) =>
    shop.featuredCategories.includes(category.name),
  );
  const shopPool =
    matchingShops.length >= 3
      ? matchingShops
      : [
          ...matchingShops,
          ...MOCK_SHOPS.filter(
            (shop) => !matchingShops.some((m) => m.id === shop.id),
          ),
        ];

  const shops: CategoryShopSummary[] = shopPool.map((shop) => ({
    id: shop.id,
    name: shop.name,
    addressShort: shop.address.split(",").slice(0, 2).join(", ").trim(),
    distanceKm: shop.distanceKm,
    productCount: shop.productCount,
    isOpen: shop.isOpen,
    area: shop.area,
  }));

  const areaSet = new Set<string>(["Malviya Nagar, Jaipur"]);
  for (const p of products) areaSet.add(p.area);
  for (const s of shops) areaSet.add(s.area);

  return {
    category,
    allCategories: CATEGORY_LIST,
    products,
    shops,
    availableAreas: Array.from(areaSet),
  };
}