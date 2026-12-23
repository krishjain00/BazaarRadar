export type ProductCategory =
  | "Staples & Grains"
  | "Dairy & Breakfast"
  | "Beverages"
  | "Snacks & Sweets"
  | "Personal Care"
  | "Household Needs";

export type PriceFilterTab = "all" | "visible" | "hidden" | "above_market";

export interface StoreProductItem {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: ProductCategory;
  sellingPrice: number;
  mrp: number;
  costPrice: number;
  localAvgPrice: number;
  visibleOnStorefront: boolean;
  showPricePublicly: boolean;
}

export interface SharedCatalogueItem {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  mrp: number;
  localAvgPrice: number;
  estimatedCost: number;
  localSearches: number;
}