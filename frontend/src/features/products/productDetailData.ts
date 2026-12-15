import { MOCK_PRODUCTS, MOCK_SHOPS } from "@/features/discovery/mockData";
import type { DiscoveryProduct } from "@/features/discovery/types";
import type {
  ProductDetailView,
  ShopProductOffer,
  SimilarProductSummary,
} from "./productDetailTypes";

const PRODUCT_META_OVERRIDES: Record<
  string,
  { description: string; mrp: number; offers?: ShopProductOffer[] }
> = {
  "basmati-rice-5kg": {
    description: "Long-grain aged basmati rice",
    mrp: 540,
    offers: [
      {
        shopId: "krishna-kirana",
        shopName: "Krishna Kirana",
        addressShort: "Sector 4, Malviya Nagar",
        distanceKm: 0.4,
        closingTimeLabel: "Open till 9:30 PM",
        isOpen: true,
        price: 485,
        mrp: 540,
        availability: "in_stock",
        phone: "+91 98290 44556",
        updatedLabel: "Updated today",
      },
      {
        shopId: "jaipur-grocery-mart",
        shopName: "Jaipur Grocery Mart",
        addressShort: "Model Town Road",
        distanceKm: 0.6,
        closingTimeLabel: "Open till 10:00 PM",
        isOpen: true,
        price: 495,
        mrp: 540,
        availability: "in_stock",
        phone: "+91 98293 88990",
        updatedLabel: "Updated today",
      },
      {
        shopId: "bansal-provision",
        shopName: "Bansal Provision Store",
        addressShort: "Sector 3 Market",
        distanceKm: 0.7,
        closingTimeLabel: "Open till 9:30 PM",
        isOpen: true,
        price: 510,
        mrp: 540,
        availability: "low_stock",
        phone: "+91 98294 22110",
        updatedLabel: "Updated today",
      },
      {
        shopId: "aggarwal-general",
        shopName: "Aggarwal General Store",
        addressShort: "Sector 6, Pradhan Marg",
        distanceKm: 0.5,
        closingTimeLabel: "Open till 9:30 PM",
        isOpen: true,
        price: 520,
        mrp: 540,
        availability: "in_stock",
        phone: "+91 98292 66778",
        updatedLabel: "Updated today",
      },
    ],
  },
  "fresh-toned-milk-1l": {
    description: "Pasteurized fresh daily toned milk",
    mrp: 58,
  },
  "whole-wheat-atta-5kg": {
    description: "100% whole wheat chakki fresh flour",
    mrp: 250,
  },
  "refined-sunflower-oil-1l": {
    description: "Light & healthy refined cooking oil",
    mrp: 165,
  },
  "premium-toor-dal-1kg": {
    description: "Unpolished high-protein arhar toor dal",
    mrp: 185,
  },
  "masala-tea-granules-500g": {
    description: "Strong Assam CTC spiced tea blend",
    mrp: 170,
  },
};

function computeMrp(product: DiscoveryProduct): number {
  const override = PRODUCT_META_OVERRIDES[product.id];
  if (override) return override.mrp;
  return Math.ceil((product.maxPrice * 1.08) / 5) * 5;
}

function buildFallbackOffers(
  product: DiscoveryProduct,
  mrp: number,
): ShopProductOffer[] {
  const primaryShop =
    MOCK_SHOPS.find((s) => s.id === product.nearestShopId) ?? MOCK_SHOPS[0];

  const otherShops = MOCK_SHOPS.filter((s) => s.id !== primaryShop.id).slice(
    0,
    Math.max(2, Math.min(product.shopCount - 1, 4)),
  );

  const selectedShops = [primaryShop, ...otherShops];
  const count = selectedShops.length;
  const priceSpread = Math.max(0, product.maxPrice - product.minPrice);

  return selectedShops.map((shop, index) => {
    const stepPrice =
      count === 1
        ? product.minPrice
        : Math.round(product.minPrice + (priceSpread * index) / (count - 1));

    const closingPart = shop.timings.split("–")[1]?.trim() ?? "9:30 PM";

    return {
      shopId: shop.id,
      shopName: shop.name,
      addressShort: shop.address.split(",").slice(0, 2).join(", ").trim(),
      distanceKm: shop.distanceKm,
      closingTimeLabel: shop.isOpen
        ? `Open till ${closingPart}`
        : `Opens ${shop.timings.split("–")[0]?.trim() ?? "8:00 AM"}`,
      isOpen: shop.isOpen,
      price: stepPrice,
      mrp,
      availability:
        index === 2 || product.availability === "low_stock"
          ? "low_stock"
          : "in_stock",
      phone: shop.phone,
      updatedLabel: "Updated today",
    };
  });
}

function toSimilarSummary(product: DiscoveryProduct): SimilarProductSummary {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    sidebarCategory: product.sidebarCategory,
    minPrice: product.minPrice,
    maxPrice: product.maxPrice,
    mrp: computeMrp(product),
    shopCount: product.shopCount,
    areaShort: product.area.split(",")[0].trim(),
    imageUrl: product.imageUrl,
    packAccent: product.packAccent,
    packLabel: product.packLabel,
    packSize: product.packSize,
  };
}

export function getProductDetailById(
  productId: string,
): ProductDetailView | null {
  const product = MOCK_PRODUCTS.find((item) => item.id === productId);
  if (!product) return null;

  const override = PRODUCT_META_OVERRIDES[product.id];
  const mrp = computeMrp(product);
  const offers = override?.offers ?? buildFallbackOffers(product, mrp);

  const minPrice = Math.min(...offers.map((o) => o.price));
  const maxPrice = Math.max(...offers.map((o) => o.price));

  const sameCategory = MOCK_PRODUCTS.filter(
    (item) =>
      item.id !== product.id &&
      item.sidebarCategory === product.sidebarCategory,
  );
  const otherCategory = MOCK_PRODUCTS.filter(
    (item) =>
      item.id !== product.id &&
      item.sidebarCategory !== product.sidebarCategory,
  );

  const similarProducts = [...sameCategory, ...otherCategory]
    .slice(0, 3)
    .map(toSimilarSummary);

  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    description:
      override?.description ??
      `${product.brand} everyday ${product.chipCategory.toLowerCase()} essential`,
    packSize: product.packSize,
    chipCategory: product.chipCategory,
    sidebarCategory: product.sidebarCategory,
    area: product.area,
    mrp,
    minPrice,
    maxPrice,
    imageUrl: product.imageUrl,
    packAccent: product.packAccent,
    packLabel: product.packLabel,
    updatedLabel: "Updated today",
    offers,
    similarProducts,
  };
}