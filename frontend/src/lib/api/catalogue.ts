import { apiRequest } from "./client";

export interface CategoryResponse {
  id: string;
  parent_category_id: string | null;
  name: string;
  slug: string;
  is_active: boolean;
}

export interface ProductVariantResponse {
  id: string;
  product_id: string;
  variant_name: string | null;
  attributes: Record<string, unknown> | null;
  sku: string | null;
  barcode: string | null;
  is_active: boolean;
}

export interface ProductResponse {
  id: string;
  category_id: string;
  name: string;
  normalized_name: string;
  brand: string | null;
  description: string | null;
  base_unit: string | null;
  is_active: boolean;
  default_variant: ProductVariantResponse | null;
}

export interface ShopProductListingResponse {
  id: string;
  shop_id: string;
  variant_id: string;
  is_public: boolean;
}

export function getCategories(): Promise<CategoryResponse[]> {
  return apiRequest<CategoryResponse[]>("/catalogue/categories");
}

export function getCatalogueProducts(params?: {
  q?: string;
  category_id?: string;
}): Promise<ProductResponse[]> {
  const query = new URLSearchParams();
  if (params?.q?.trim()) query.set("q", params.q.trim());
  if (params?.category_id?.trim()) {
    query.set("category_id", params.category_id.trim());
  }
  const suffix = query.toString() ? `?${query.toString()}` : "";
  return apiRequest<ProductResponse[]>(`/catalogue/products${suffix}`);
}

export function addShopProductListing(
  shopId: string,
  payload: { variant_id: string; is_public?: boolean },
): Promise<ShopProductListingResponse> {
  return apiRequest<ShopProductListingResponse>(
    `/catalogue/shops/${shopId}/listings`,
    {
      method: "POST",
      body: { is_public: true, ...payload },
      auth: true,
    },
  );
}

export interface CategoryCreatePayload {
  name: string;
  slug: string;
  parent_category_id?: string | null;
}

export interface ProductCreatePayload {
  category_id: string;
  name: string;
  brand?: string | null;
  description?: string | null;
  base_unit?: string | null;
  variant_name?: string | null;
  attributes?: Record<string, unknown> | null;
  sku?: string | null;
  barcode?: string | null;
}

export function createCategory(
  payload: CategoryCreatePayload,
): Promise<CategoryResponse> {
  return apiRequest<CategoryResponse>("/catalogue/categories", {
    method: "POST",
    body: { parent_category_id: null, ...payload },
    auth: true,
  });
}

export function createCatalogueProduct(
  payload: ProductCreatePayload,
): Promise<ProductResponse> {
  return apiRequest<ProductResponse>("/catalogue/products", {
    method: "POST",
    body: payload,
    auth: true,
  });
}

export function removeShopProductListing(
  shopId: string,
  variantId: string,
): Promise<ShopProductListingResponse> {
  return apiRequest<ShopProductListingResponse>(
    `/catalogue/shops/${shopId}/listings/${variantId}`,
    {
      method: "DELETE",
      auth: true,
    },
  );
}