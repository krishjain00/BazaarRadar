export type InventoryStatus = "in_stock" | "low_stock" | "out_of_stock";

export type AdjustmentMode = "add" | "remove" | "correct";

export type InventoryCategory =
  | "Staples & Grains"
  | "Dairy & Breakfast"
  | "Beverages"
  | "Snacks & Sweets"
  | "Personal Care"
  | "Household Needs";

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  brand: string;
  category: InventoryCategory;
  currentStock: number;
  minLevel: number;
  sellingPrice: number;
  isLiveOnStorefront: boolean;
}

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  mode: AdjustmentMode;
  summaryLabel: string;
  reason: string;
  timeAgo: string;
}