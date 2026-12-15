import type {
  AvailabilityStatus,
  TopCategoryChip,
} from "@/features/discovery/types";

export type ShopProductSort = "price_asc" | "price_desc" | "name_asc";

export interface ShopCatalogItem {
  productId: string;
  name: string;
  brand: string;
  packSize: string;
  chipCategory: Exclude<TopCategoryChip, "All">;
  sidebarCategory: string;
  price: number;
  mrp: number;
  availability: AvailabilityStatus;
  isBestLocalPrice: boolean;
  imageUrl?: string;
  packAccent: string;
  packLabel: string;
}

export interface ShopStorefrontView {
  id: string;
  name: string;
  category: string;
  description: string;
  area: string;
  areaShort: string;
  address: string;
  distanceKm: number;
  isOpen: boolean;
  timings: string;
  phone: string;
  whatsappDigits: string;
  listedCount: number;
  updatedLabel: string;
  featuredCategories: string[];
  products: ShopCatalogItem[];
}