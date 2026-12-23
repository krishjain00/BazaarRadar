import type {
  CustomerInquiryItem,
  DateRangeOption,
  DemandStockRow,
  SearchTrendItem,
  ShopProfileSummary,
  SmartRecommendationItem,
} from "./dashboardTypes";

export const DEMO_SHOP: ShopProfileSummary = {
  id: "krishna-kirana",
  name: "Krishna Kirana",
  ownerName: "Ramesh Kumar",
  ownerFirstName: "Ramesh",
  locality: "Sector 4, Malviya Nagar",
  fullAddress: "Sector 4, Malviya Nagar, Jaipur",
  visibilityRadiusKm: 3,
  isLive: true,
};

export const DATE_RANGE_LABELS: Record<DateRangeOption, string> = {
  "7d": "Last 7 days (Dec 8 - Dec 15)",
  "30d": "Last 30 days (Nov 15 - Dec 15)",
  "90d": "Last 90 days (Sep 16 - Dec 15)",
};

export const KPI_BY_RANGE: Record<
  DateRangeOption,
  {
    views: string;
    viewsDelta: string;
    totalInquiries: number;
    leadsValue: string;
    leadsDelta: string;
  }
> = {
  "7d": {
    views: "390 views",
    viewsDelta: "+9% vs prior week",
    totalInquiries: 12,
    leadsValue: "₹9,650",
    leadsDelta: "+6% market demand",
  },
  "30d": {
    views: "1,420 views",
    viewsDelta: "+14% vs last week",
    totalInquiries: 38,
    leadsValue: "₹34,800",
    leadsDelta: "+8% market demand",
  },
  "90d": {
    views: "4,180 views",
    viewsDelta: "+21% vs last quarter",
    totalInquiries: 114,
    leadsValue: "₹1,02,400",
    leadsDelta: "+12% market demand",
  },
};

export const INITIAL_DEMAND_ROWS: DemandStockRow[] = [
  {
    id: "basmati-rice-5kg",
    productName: "Premium Basmati Rice 5kg",
    brand: "India Gate",
    localDemandLabel: "High Demand (+22%)",
    stockUnits: 8,
    status: "in_stock",
    sellingPrice: 495,
  },
  {
    id: "fresh-toned-milk-1l",
    productName: "Fresh Toned Milk 1L",
    brand: "Saras",
    localDemandLabel: "Very High Demand",
    stockUnits: 15,
    status: "in_stock",
    sellingPrice: 55,
  },
  {
    id: "whole-wheat-atta-5kg",
    productName: "Whole Wheat Atta 5kg",
    brand: "Aashirvaad",
    localDemandLabel: "High Demand",
    stockUnits: 2,
    status: "low_stock",
    sellingPrice: 218,
  },
  {
    id: "refined-sunflower-oil-1l",
    productName: "Refined Sunflower Oil 1L",
    brand: "Fortune",
    localDemandLabel: "High Demand",
    stockUnits: 0,
    status: "out_of_stock",
    sellingPrice: 140,
  },
  {
    id: "premium-toor-dal-1kg",
    productName: "Premium Toor Dal 1kg",
    brand: "Tata Sampann",
    localDemandLabel: "Rising Demand (+18%)",
    stockUnits: null,
    status: "not_listed",
    sellingPrice: 165,
  },
];

export const INITIAL_INQUIRIES: CustomerInquiryItem[] = [
  {
    id: "inq-1",
    question: "Is India Gate Basmati 5kg available today?",
    customerName: "Ankit S.",
    distanceLabel: "0.4 km away",
    timeAgo: "10m ago",
    replied: false,
  },
  {
    id: "inq-2",
    question: "Do you deliver Fresh Saras Milk in Sector 4?",
    customerName: "Priya M.",
    distanceLabel: "0.3 km away",
    timeAgo: "1h ago",
    replied: false,
  },
  {
    id: "inq-3",
    question: "What is the price of Aashirvaad Atta 5kg?",
    customerName: "Ramesh G.",
    distanceLabel: "0.6 km away",
    timeAgo: "3h ago",
    replied: false,
  },
  {
    id: "inq-4",
    question: "Is Fortune Sunflower Oil 1L back in stock?",
    customerName: "Neha K.",
    distanceLabel: "0.8 km away",
    timeAgo: "4h ago",
    replied: false,
  },
];

export const INITIAL_RECOMMENDATIONS: SmartRecommendationItem[] = [
  {
    id: "rec-tata-salt",
    productName: "Tata Salt Iodized 1kg",
    brand: "Tata",
    localSearches: 62,
    suggestedPrice: 28,
    added: false,
  },
  {
    id: "rec-amul-butter",
    productName: "Amul Butter 100g",
    brand: "Amul",
    localSearches: 48,
    suggestedPrice: 60,
    added: false,
  },
];

export const LOCAL_SEARCH_TRENDS: SearchTrendItem[] = [
  { category: "Staples & Grains", percentage: 42 },
  { category: "Dairy", percentage: 28 },
  { category: "Snacks", percentage: 15 },
  { category: "Tea & Beverages", percentage: 15 },
];