export type AvailabilityStatus = "in_stock" | "low_stock";

export type TopCategoryChip =
  | "All"
  | "Groceries"
  | "Dairy"
  | "Fruits & Vegetables"
  | "Snacks"
  | "Personal Care"
  | "Household";

export type SidebarCategory =
  | "Staples & Grains"
  | "Dairy & Breakfast"
  | "Beverages"
  | "Snacks & Sweets"
  | "Personal Care"
  | "Household Needs";

export type DistanceFilter = "2" | "5" | "all";

export type SortOption =
  | "price_asc"
  | "price_desc"
  | "distance_asc"
  | "shops_desc";

export type SearchViewMode = "products" | "shops";

export interface DiscoveryProduct {
  id: string;
  name: string;
  brand: string;
  packSize: string;
  chipCategory: Exclude<TopCategoryChip, "All">;
  sidebarCategory: SidebarCategory;
  minPrice: number;
  maxPrice: number;
  availability: AvailabilityStatus;
  shopCount: number;
  nearestShopName: string;
  nearestShopId: string;
  distanceKm: number;
  area: string;
  imageUrl?: string;
  packAccent: string;
  packLabel: string;
}

export interface DiscoveryShop {
  id: string;
  name: string;
  category: string;
  area: string;
  address: string;
  distanceKm: number;
  productCount: number;
  isOpen: boolean;
  timings: string;
  phone: string;
  featuredCategories: string[];
}