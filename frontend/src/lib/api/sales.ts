import { apiRequest } from "./client";

export interface SaleItemCreatePayload {
  inventory_id: string;
  quantity: number;
  unit_price: number;
}

export interface SaleCreatePayload {
  shop_id: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  payment_method: string;
  note?: string | null;
  items: SaleItemCreatePayload[];
}

export interface SaleItemOut {
  inventory_id: string;
  variant_id: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  remaining_stock: number;
}

export interface SaleOut {
  sale_id: string;
  shop_id: string;
  created_at: string;
  payment_method: string;
  total_amount: number;
  items: SaleItemOut[];
}

export function createSale(payload: SaleCreatePayload): Promise<SaleOut> {
  return apiRequest<SaleOut>("/sales", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export interface SaleRecordOut {
  id: string;
  shop_id: string;
  variant_id: string;
  product_name: string | null;
  brand: string | null;
  variant_name: string | null;
  quantity_sold: number;
  unit_selling_price: number;
  line_total: number;
  source: string;
  payment_method: string | null;
  sold_at: string;
}

export function getShopSales(
  shopId: string,
  limit = 100,
): Promise<SaleRecordOut[]> {
  const query = new URLSearchParams({
    shop_id: shopId,
    limit: String(limit),
  });
  return apiRequest<SaleRecordOut[]>(`/sales?${query.toString()}`, {
    auth: true,
  });
}