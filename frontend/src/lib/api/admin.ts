import { apiRequest } from "./client";

export type AdminShopStatus = "ACTIVE" | "REJECTED" | "SUSPENDED" | "PENDING";

export interface AdminOverviewOut {
  total_users: number;
  total_shops: number;
  active_shops: number;
  total_products: number;
  total_inventory_items: number;
}

export function getAdminOverview(): Promise<AdminOverviewOut> {
  return apiRequest<AdminOverviewOut>("/admin/overview", {
    auth: true,
  });
}

export function updateShopStatus(
  shopId: string,
  status: AdminShopStatus,
): Promise<unknown> {
  return apiRequest<unknown>(`/admin/shops/${shopId}/status`, {
    method: "PATCH",
    body: { status },
    auth: true,
  });
}

export interface AdminShopOut {
  id: string;
  name: string;
  owner_name: string;
  phone: string;
  address_line: string;
  city: string;
  state: string;
  status: string;
  participation_mode: string;
  inventory_count: number;
}

export function getAdminShops(
  status?: AdminShopStatus,
): Promise<AdminShopOut[]> {
  const suffix = status ? `?status=${encodeURIComponent(status)}` : "";
  return apiRequest<AdminShopOut[]>(`/admin/shops${suffix}`, {
    auth: true,
  });
}