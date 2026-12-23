"use client";

import { useEffect, useState } from "react";

import {
  getNearbyOffers,
  type NearbyProductOffer,
} from "@/lib/api/discovery";
import { DEFAULT_LOCATION } from "@/lib/api/location";
import { getNearbyShops, type NearbyShopResponse } from "@/lib/api/shops";
import type {
  DiscoveryProduct,
  DiscoveryShop,
  SidebarCategory,
  TopCategoryChip,
} from "./types";

const AREA_COORDS: Record<string, { lat: number; lng: number }> = {
  "Malviya Nagar, Jaipur": { lat: 26.8549, lng: 75.8243 },
  "Vaishali Nagar, Jaipur": { lat: 26.9124, lng: 75.7436 },
  "Mansarovar, Jaipur": { lat: 26.8682, lng: 75.7647 },
  "Raja Park, Jaipur": { lat: 26.8976, lng: 75.8286 },
  "Tonk Road, Jaipur": { lat: 26.8421, lng: 75.7985 },
  "All areas": { lat: DEFAULT_LOCATION.lat, lng: DEFAULT_LOCATION.lng },
};

function inferCategories(name: string): {
  chipCategory: Exclude<TopCategoryChip, "All">;
  sidebarCategory: SidebarCategory;
  packAccent: string;
} {
  const lower = name.toLowerCase();
  if (
    lower.includes("milk") ||
    lower.includes("paneer") ||
    lower.includes("curd") ||
    lower.includes("butter")
  ) {
    return {
      chipCategory: "Dairy",
      sidebarCategory: "Dairy & Breakfast",
      packAccent: "#1d6fb8",
    };
  }
  if (
    lower.includes("tea") ||
    lower.includes("coffee") ||
    lower.includes("juice")
  ) {
    return {
      chipCategory: "Groceries",
      sidebarCategory: "Beverages",
      packAccent: "#b54708",
    };
  }
  if (
    lower.includes("bhujia") ||
    lower.includes("biscuit") ||
    lower.includes("maggi") ||
    lower.includes("noodle")
  ) {
    return {
      chipCategory: "Snacks",
      sidebarCategory: "Snacks & Sweets",
      packAccent: "#c2410c",
    };
  }
  if (
    lower.includes("soap") ||
    lower.includes("paste") ||
    lower.includes("shampoo") ||
    lower.includes("handwash")
  ) {
    return {
      chipCategory: "Personal Care",
      sidebarCategory: "Personal Care",
      packAccent: "#0f766e",
    };
  }
  if (
    lower.includes("surf") ||
    lower.includes("vim") ||
    lower.includes("detergent") ||
    lower.includes("dishwash")
  ) {
    return {
      chipCategory: "Household",
      sidebarCategory: "Household Needs",
      packAccent: "#15803d",
    };
  }
  return {
    chipCategory: "Groceries",
    sidebarCategory: "Staples & Grains",
    packAccent: "#067134",
  };
}

function mapOffersToProducts(
  offers: NearbyProductOffer[],
  selectedArea: string,
): DiscoveryProduct[] {
  const grouped = new Map<string, NearbyProductOffer[]>();

  for (const offer of offers) {
    const existing = grouped.get(offer.product_id) ?? [];
    existing.push(offer);
    grouped.set(offer.product_id, existing);
  }

  const results: DiscoveryProduct[] = [];

  for (const [productId, group] of grouped.entries()) {
    const priced = group.filter(
      (o) => typeof o.selling_price === "number" && o.selling_price > 0,
    );
    const prices = priced.map((o) => Number(o.selling_price));
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : minPrice;

    const nearest = [...group].sort(
      (a, b) => a.distance_meters - b.distance_meters,
    )[0];

    const anyInStock = group.some((o) => o.in_stock);
    const { chipCategory, sidebarCategory, packAccent } = inferCategories(
      nearest.product_name,
    );

    results.push({
      id: productId,
      name: nearest.product_name,
      brand: nearest.brand ?? "Local Brand",
      packSize: nearest.variant_name ?? nearest.base_unit ?? "1 unit",
      chipCategory,
      sidebarCategory,
      minPrice,
      maxPrice,
      availability: anyInStock ? "in_stock" : "low_stock",
      shopCount: new Set(group.map((o) => o.shop_id)).size,
      nearestShopName: nearest.shop_name,
      nearestShopId: nearest.shop_id,
      distanceKm: Number((nearest.distance_meters / 1000).toFixed(1)),
      area:
        selectedArea === "All areas"
          ? `${nearest.city}, Rajasthan`
          : selectedArea,
      packAccent,
      packLabel: nearest.product_name,
    });
  }

  return results;
}

function mapShops(
  shops: NearbyShopResponse[],
  selectedArea: string,
): DiscoveryShop[] {
  return shops.map((shop) => ({
    id: shop.id,
    name: shop.name,
    category: "Local Store",
    area:
      selectedArea === "All areas" ? `${shop.city}, ${shop.state}` : selectedArea,
    address: `${shop.address_line}, ${shop.city}`,
    distanceKm: Number((shop.distance_meters / 1000).toFixed(1)),
    productCount: 0,
    isOpen: shop.status === "ACTIVE" || shop.status === "APPROVED",
    timings: "8:00 AM – 9:30 PM",
    phone: shop.phone,
    featuredCategories: ["Groceries", "Dairy", "Household"],
  }));
}

export function useLiveDiscovery(params: {
  selectedArea: string;
  appliedQuery: string;
}) {
  const [liveProducts, setLiveProducts] = useState<DiscoveryProduct[]>([]);
  const [liveShops, setLiveShops] = useState<DiscoveryShop[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const coords =
      AREA_COORDS[params.selectedArea] ?? {
        lat: DEFAULT_LOCATION.lat,
        lng: DEFAULT_LOCATION.lng,
      };

    setIsLoading(true);

    Promise.all([
      getNearbyOffers({
        lat: coords.lat,
        lng: coords.lng,
        radius_km: 15,
        q: params.appliedQuery || undefined,
      }).catch(() => [] as NearbyProductOffer[]),
      getNearbyShops({
        lat: coords.lat,
        lng: coords.lng,
        radius_km: 15,
      }).catch(() => [] as NearbyShopResponse[]),
    ])
      .then(([offers, shops]) => {
        if (cancelled) return;
        setLiveProducts(mapOffersToProducts(offers, params.selectedArea));
        setLiveShops(mapShops(shops, params.selectedArea));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [params.selectedArea, params.appliedQuery]);

  return { liveProducts, liveShops, isLoading };
}