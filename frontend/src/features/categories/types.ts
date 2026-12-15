import type {
  AvailabilityStatus,
  TopCategoryChip,
} from "@/features/discovery/types";

export type CategoryIconName =
  | "basket"
  | "milk"
  | "apple"
  | "cookie"
  | "sparkles"
  | "home";

export type CategorySortMode =
  | "price_asc"
  | "price_desc"
  | "nearest"
  | "most_shops";

export interface CategoryMeta {
  slug: string;
  name: Exclude<TopCategoryChip, "All">;
  description: string;
  icon: CategoryIconName;
  subcategories: string[];
}

export interface CategoryProductItem {
  id: string;
  name: string;
  brand: string;
  packSize: string;
  sidebarCategory: string;
  subcategory: string;
  minPrice: number;
  maxPrice: number;
  mrp: number;
  shopCount: number;
  availability: AvailabilityStatus;
  nearestShopId: string;
  nearestShopName: string;
  nearestDistanceKm: number;
  area: string;
  imageUrl?: string;
  packAccent: string;
  packLabel: string;
}

export interface CategoryShopSummary {
  id: string;
  name: string;
  addressShort: string;
  distanceKm: number;
  productCount: number;
  isOpen: boolean;
  area: string;
}

export interface CategoryPageData {
  category: CategoryMeta;
  allCategories: CategoryMeta[];
  products: CategoryProductItem[];
  shops: CategoryShopSummary[];
  availableAreas: string[];
}