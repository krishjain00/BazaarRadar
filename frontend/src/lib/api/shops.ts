import { apiRequest } from "./client";

export type ParticipationMode = "BASIC" | "INTELLIGENCE";
export type ShopRole = "OWNER" | "MANAGER" | "STAFF";

export interface ShopResponse {
  id: string;
  name: string;
  description: string | null;
  phone: string;
  whatsapp_number: string | null;
  address_line: string;
  city: string;
  state: string;
  postal_code: string | null;
  status: string;
  participation_mode: ParticipationMode;
  show_products: boolean;
  show_prices: boolean;
  show_stock_status: boolean;
  business_type?: string;
}

export interface MyShopResponse extends ShopResponse {
  shop_role: ShopRole;
  joined_at: string;
}

export interface NearbyShopResponse extends ShopResponse {
  distance_meters: number;
}

export interface ShopCreatePayload {
  name: string;
  description?: string | null;
  phone: string;
  whatsapp_number?: string | null;
  address_line: string;
  city: string;
  state: string;
  postal_code?: string | null;
  latitude: number;
  longitude: number;
  participation_mode?: ParticipationMode;
  show_products?: boolean;
  show_prices?: boolean;
  show_stock_status?: boolean;
  business_type?: string;
}

export interface ShopMemberAddPayload {
  email: string;
  shop_role: "STAFF" | "MANAGER";
}

export interface ShopMemberResponse {
  id: string;
  shop_id: string;
  user_id: string;
  shop_role: string;
  joined_at: string;
}

export function getMyShops(accessToken?: string): Promise<MyShopResponse[]> {
  if (accessToken) {
    return apiRequest<MyShopResponse[]>("/shops/me", {
      auth: false,
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });
  }

  return apiRequest<MyShopResponse[]>("/shops/me", { auth: true });
}

export function createShop(payload: ShopCreatePayload): Promise<ShopResponse> {
  return apiRequest<ShopResponse>("/shops", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function getNearbyShops(params: {
  lat: number;
  lng: number;
  radius_km?: number;
  city?: string;
  business_type?: string;
}): Promise<NearbyShopResponse[]> {
  const query = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
  });

  if (params.radius_km !== undefined) {
    query.set("radius_km", String(params.radius_km));
  }
  if (params.city?.trim()) {
    query.set("city", params.city.trim());
  }
  if (params.business_type?.trim()) {
    query.set("business_type", params.business_type.trim().toLowerCase());
  }

  return apiRequest<NearbyShopResponse[]>(`/shops/nearby?${query.toString()}`);
}

export function addShopMember(
  shopId: string,
  payload: ShopMemberAddPayload,
): Promise<ShopMemberResponse> {
  return apiRequest<ShopMemberResponse>(`/shops/${shopId}/members`, {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export interface ShopUpdatePayload {
  name?: string;
  description?: string | null;
  phone?: string;
  whatsapp_number?: string | null;
  address_line?: string;
  city?: string;
  state?: string;
  postal_code?: string | null;
  participation_mode?: ParticipationMode;
  show_products?: boolean;
  show_prices?: boolean;
  show_stock_status?: boolean;
  business_type?: string;
}

export function updateShop(
  shopId: string,
  payload: ShopUpdatePayload,
): Promise<ShopResponse> {
  return apiRequest<ShopResponse>(`/shops/${shopId}`, {
    method: "PATCH",
    body: payload,
    auth: true,
  });
}