import { apiRequest } from "./client";

export interface NearbyProductOffer {
  shop_id: string;
  shop_name: string;
  city: string;
  phone: string;
  whatsapp_number: string | null;
  distance_meters: number;
  product_id: string;
  product_name: string;
  brand: string | null;
  base_unit: string | null;
  variant_id: string;
  variant_name: string | null;
  inventory_id: string;
  stock_quantity: number | null;
  in_stock: boolean;
  selling_price: number | null;
}

export function getNearbyOffers(params: {
  lat: number;
  lng: number;
  radius_km?: number;
  q?: string;
  in_stock_only?: boolean;
}): Promise<NearbyProductOffer[]> {
  const query = new URLSearchParams({
    lat: String(params.lat),
    lng: String(params.lng),
  });

  if (params.radius_km !== undefined) {
    query.set("radius_km", String(params.radius_km));
  }
  if (params.q?.trim()) {
    query.set("q", params.q.trim());
  }
  if (params.in_stock_only !== undefined) {
    query.set("in_stock_only", String(params.in_stock_only));
  }

  return apiRequest<NearbyProductOffer[]>(
    `/discovery/nearby?${query.toString()}`,
  );
}