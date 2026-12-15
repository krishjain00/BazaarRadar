import type {
  AdminDateRange,
  CatalogueModerationItem,
  LocalityDistributionItem,
  PendingShopItem,
} from "./types";

export const ADMIN_DATE_RANGE_LABELS: Record<AdminDateRange, string> = {
  "7d": "Last 7 days (Dec 8 - Dec 15)",
  "30d": "Last 30 days (Nov 15 - Dec 15)",
  "90d": "Last 90 days (Sep 16 - Dec 15)",
};

export const PLATFORM_KPI_BY_RANGE: Record<
  AdminDateRange,
  {
    activeShopsDelta: string;
    skuDelta: string;
    usersCount: string;
    usersDelta: string;
    dailyEnquiries: number;
  }
> = {
  "7d": {
    activeShopsDelta: "+4 this wk",
    skuDelta: "+9 this week",
    usersCount: "2,840 users",
    usersDelta: "+6% active",
    dailyEnquiries: 342,
  },
  "30d": {
    activeShopsDelta: "+12 this mo",
    skuDelta: "+9 this week",
    usersCount: "2,840 users",
    usersDelta: "+18% active",
    dailyEnquiries: 342,
  },
  "90d": {
    activeShopsDelta: "+31 this qtr",
    skuDelta: "+34 this qtr",
    usersCount: "2,840 users",
    usersDelta: "+29% active",
    dailyEnquiries: 318,
  },
};

export const INITIAL_PENDING_SHOPS: PendingShopItem[] = [
  {
    id: "shop-req-1",
    shopName: "Mahaveer Supermart",
    ownerName: "Rajesh Jain",
    locality: "Vaishali Nagar, Jaipur",
    areaKey: "Vaishali Nagar",
    mode: "Intelligence",
    status: "pending",
    phone: "+91 98295 11223",
    address: "Plot 14, Amrapali Marg, Vaishali Nagar, Jaipur",
    submittedAt: "2 hours ago",
    initialCatalogCount: 64,
  },
  {
    id: "shop-req-2",
    shopName: "Shree Ganesh Kirana",
    ownerName: "Mohan Lal",
    locality: "Mansarovar, Jaipur",
    areaKey: "Mansarovar",
    mode: "Basic",
    status: "pending",
    phone: "+91 98291 77889",
    address: "Sector 7, Madhyam Marg, Mansarovar, Jaipur",
    submittedAt: "5 hours ago",
    initialCatalogCount: 38,
  },
  {
    id: "shop-req-3",
    shopName: "FreshMart Dairy & More",
    ownerName: "Sunita Devi",
    locality: "Malviya Nagar, Jaipur",
    areaKey: "Malviya Nagar",
    mode: "Intelligence",
    status: "pending",
    phone: "+91 98290 55441",
    address: "Block C, Sector 5, Malviya Nagar, Jaipur",
    submittedAt: "Yesterday",
    initialCatalogCount: 45,
  },
  {
    id: "shop-req-4",
    shopName: "Patel Provision Store",
    ownerName: "Dinesh Patel",
    locality: "Tonk Road, Jaipur",
    areaKey: "Tonk Road & Others",
    mode: "Basic",
    status: "pending",
    phone: "+91 98294 33221",
    address: "Near Gopalpura Bypass, Tonk Road, Jaipur",
    submittedAt: "Yesterday",
    initialCatalogCount: 29,
  },
];

export const INITIAL_CATALOGUE_MODERATION: CatalogueModerationItem[] = [
  {
    id: "sku-req-1",
    productName: "Amul Gold Milk 1L",
    category: "Dairy",
    requestedByShop: "Sharma Dairy",
    mrp: 68,
    approved: false,
  },
  {
    id: "sku-req-2",
    productName: "Catch Kitchen King 100g",
    category: "Spices",
    requestedByShop: "Krishna Kirana",
    mrp: 92,
    approved: false,
  },
  {
    id: "sku-req-3",
    productName: "Dettol Handwash 200ml",
    category: "Personal Care",
    requestedByShop: "Aggarwal Store",
    mrp: 99,
    approved: false,
  },
];

export const INITIAL_LOCALITY_DISTRIBUTION: LocalityDistributionItem[] = [
  { locality: "Malviya Nagar", shopCount: 46 },
  { locality: "Mansarovar", shopCount: 34 },
  { locality: "Vaishali Nagar", shopCount: 28 },
  { locality: "Tonk Road & Others", shopCount: 20 },
];

export const PLATFORM_CATEGORIES = [
  "Groceries",
  "Dairy",
  "Fruits & Vegetables",
  "Snacks",
  "Personal Care",
  "Household",
];