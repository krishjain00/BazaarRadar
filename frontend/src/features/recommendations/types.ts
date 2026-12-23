export type RecommendationStatus = "not_listed" | "low_stock";

export type RecommendationFilterTab =
  | "all"
  | "not_listed"
  | "restock_soon"
  | "rising_fast";

export type RadiusOption = "2" | "3" | "5";

export interface StockRecommendation {
  id: string;
  productName: string;
  brand: string;
  category: string;
  localSearches: number;
  growthPct: number;
  status: RecommendationStatus;
  currentStock: number | null;
  minLevel: number;
  estMonthlyUpside: number;
  matchScore: number;
  searchRadiusKm: number;
  nearbyShopsWithStock: number;
  suggestedUnits: number;
  targetPrice: number;
  actioned: boolean;
  dismissed: boolean;
}

export interface CategoryDemandTrend {
  category: string;
  percentage: number;
}