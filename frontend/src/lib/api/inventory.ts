import { apiRequest } from "./client";

export type InventoryEventType =
  | "STOCK_ADDED"
  | "STOCK_REMOVED"
  | "STOCK_CORRECTED"
  | "SALE"
  | "CSV_IMPORT";

export interface InventoryResponse {
  id: string;
  shop_id: string;
  variant_id: string;
  stock_quantity: number | string;
  selling_price: number | string | null;
  purchase_price: number | string | null;
  minimum_stock: number | string | null;
  minimum_order_quantity: number | string | null;
  lead_time_days: number | null;
  is_public: boolean;
  price_is_public: boolean;
  stock_status_is_public: boolean;
  is_active: boolean;
}

export interface InventoryUpsertPayload {
  shop_id: string;
  variant_id: string;
  stock_quantity: number;
  selling_price?: number | null;
  purchase_price?: number | null;
  minimum_stock?: number | null;
  minimum_order_quantity?: number | null;
  lead_time_days?: number | null;
  is_public?: boolean;
  price_is_public?: boolean;
  stock_status_is_public?: boolean;
  note?: string | null;
}

export interface StockAdjustPayload {
  event_type: InventoryEventType;
  quantity: number;
  source?: string;
  note?: string | null;
}

export function getShopInventory(shopId: string): Promise<InventoryResponse[]> {
  return apiRequest<InventoryResponse[]>(`/inventory/shop/${shopId}`, {
    auth: true,
  });
}

export function upsertInventory(
  payload: InventoryUpsertPayload,
): Promise<InventoryResponse> {
  return apiRequest<InventoryResponse>("/inventory", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function adjustStock(
  inventoryId: string,
  payload: StockAdjustPayload,
): Promise<InventoryResponse> {
  return apiRequest<InventoryResponse>(`/inventory/${inventoryId}/adjust`, {
    method: "POST",
    body: payload,
    auth: true,
  });
}