export type PaymentMode = "UPI" | "Cash";

export type SalesFilterTab = "all" | "today" | "upi" | "cash";

export type ChartPeriod = "7D" | "30D" | "90D";

export type SalesCategory =
  | "Staples & Grains"
  | "Dairy & Breakfast"
  | "Beverages"
  | "Snacks & Sweets"
  | "Personal Care"
  | "Household Needs";

export interface SaleProductOption {
  id: string;
  inventoryId?: string;
  name: string;
  brand: string;
  category: SalesCategory;
  unitPrice: number;
  costPrice: number;
  currentStock: number;
}

export interface SaleEntry {
  id: string;
  productId: string;
  productName: string;
  brand: string;
  category: SalesCategory;
  quantity: number;
  unitPrice: number;
  costPrice: number;
  totalAmount: number;
  paymentMode: PaymentMode;
  timeLabel: string;
  isToday: boolean;
}

export interface RevenueChartPoint {
  label: string;
  fullLabel: string;
  upiRevenue: number;
  cashRevenue: number;
}

export interface TopSellingProduct {
  productId: string;
  name: string;
  unitsSold: number;
  revenue: number;
}