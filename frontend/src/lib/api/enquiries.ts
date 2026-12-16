import { apiRequest } from "./client";

export interface EnquiryCreatePayload {
  shop_id: string;
  variant_id?: string | null;
  customer_name: string;
  customer_phone: string;
  message: string;
}

export interface EnquiryOut {
  id: string;
  shop_id: string;
  variant_id: string | null;
  customer_name: string;
  customer_phone: string | null;
  message: string;
  status: string;
  created_at: string;
}

export function createEnquiry(
  payload: EnquiryCreatePayload,
): Promise<EnquiryOut> {
  return apiRequest<EnquiryOut>("/enquiries", {
    method: "POST",
    body: payload,
    auth: false,
  });
}

export function getShopEnquiries(shopId: string): Promise<EnquiryOut[]> {
  const query = new URLSearchParams({ shop_id: shopId });
  return apiRequest<EnquiryOut[]>(`/enquiries?${query.toString()}`, {
    auth: true,
  });
}

export function updateEnquiryStatus(
  enquiryId: string,
  status: string,
): Promise<EnquiryOut> {
  return apiRequest<EnquiryOut>(`/enquiries/${enquiryId}/status`, {
    method: "PATCH",
    body: { status },
    auth: true,
  });
}