export type StockStatus =
  | "in_stock"
  | "low_stock"
  | "out_of_stock"
  | "not_listed";

export type DateRangeOption = "7d" | "30d" | "90d";

export interface ShopProfileSummary {
  id: string;
  name: string;
  ownerName: string;
  ownerFirstName: string;
  locality: string;
  fullAddress: string;
  visibilityRadiusKm: number;
  isLive: boolean;
}

export interface DemandStockRow {
  id: string;
  productName: string;
  brand: string;
  localDemandLabel: string;
  stockUnits: number | null;
  status: StockStatus;
  sellingPrice: number;
}

export interface CustomerInquiryItem {
  id: string;
  question: string;
  customerName: string;
  distanceLabel: string;
  timeAgo: string;
  replied: boolean;
  replyText?: string;
}

export interface SmartRecommendationItem {
  id: string;
  productName: string;
  brand: string;
  localSearches: number;
  suggestedPrice: number;
  added: boolean;
}

export interface SearchTrendItem {
  category: string;
  percentage: number;
}