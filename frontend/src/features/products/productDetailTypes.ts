import type { AvailabilityStatus } from "@/features/discovery/types";

export type OfferSortMode = "lowest_price" | "nearest";

export interface ShopProductOffer {
  shopId: string;
  variantId?: string;
  shopName: string;
  addressShort: string;
  distanceKm: number;
  closingTimeLabel: string;
  isOpen: boolean;
  price: number;
  mrp: number;
  availability: AvailabilityStatus;
  phone: string;
  updatedLabel: string;
}

export interface SimilarProductSummary {
  id: string;
  name: string;
  brand: string;
  sidebarCategory: string;
  minPrice: number;
  maxPrice: number;
  mrp: number;
  shopCount: number;
  areaShort: string;
  imageUrl?: string;
  packAccent: string;
  packLabel: string;
  packSize: string;
}

export interface ProductDetailView {
  id: string;
  name: string;
  brand: string;
  description: string;
  packSize: string;
  chipCategory: string;
  sidebarCategory: string;
  area: string;
  mrp: number;
  minPrice: number;
  maxPrice: number;
  imageUrl?: string;
  packAccent: string;
  packLabel: string;
  updatedLabel: string;
  offers: ShopProductOffer[];
  similarProducts: SimilarProductSummary[];
}