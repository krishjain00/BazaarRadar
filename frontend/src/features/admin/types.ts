export type AdminDateRange = "7d" | "30d" | "90d";

export type ShopApprovalStatus = "pending" | "approved" | "rejected";

export type ShopMode = "Intelligence" | "Basic";

export interface PendingShopItem {
  id: string;
  shopName: string;
  ownerName: string;
  locality: string;
  areaKey: "Malviya Nagar" | "Mansarovar" | "Vaishali Nagar" | "Tonk Road & Others";
  mode: ShopMode;
  status: ShopApprovalStatus;
  phone: string;
  address: string;
  submittedAt: string;
  initialCatalogCount: number;
}

export interface CatalogueModerationItem {
  id: string;
  productName: string;
  category: string;
  requestedByShop: string;
  mrp: number;
  approved: boolean;
}

export interface LocalityDistributionItem {
  locality: "Malviya Nagar" | "Mansarovar" | "Vaishali Nagar" | "Tonk Road & Others";
  shopCount: number;
}