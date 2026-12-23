const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://127.0.0.1:8000"
).replace(/\/$/, "");

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${API_BASE_URL}${url.startsWith("/") ? "" : "/"}${url}`;
}

export interface BusinessTypeItem {
  slug: string;
  label: string;
}

export interface ShopCategory {
  id: string;
  shop_id: string;
  name: string;
  slug: string;
  description: string | null;
  display_order: number;
  is_active: boolean;
  product_count: number;
  created_at: string;
}

export interface ShopCategoryCreatePayload {
  name: string;
  description?: string | null;
  display_order?: number;
}

export interface ShopCategoryUpdatePayload {
  name?: string;
  description?: string | null;
  display_order?: number;
  is_active?: boolean;
}

export interface ProductImage {
  id: string;
  product_id: string;
  variant_id: string | null;
  image_url: string;
  display_order: number;
  is_primary: boolean;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string | null;
  variant_label: string;
  attributes: Record<string, string | number | boolean>;
  price: number | string;
  mrp: number | string | null;
  is_default: boolean;
  is_active: boolean;
  stock_quantity: number | string | null;
  inventory_id: string | null;
}

export interface ProductVariantCreatePayload {
  variant_label: string;
  attributes?: Record<string, string | number | boolean>;
  sku?: string | null;
  price: number;
  mrp?: number | null;
  is_default?: boolean;
  initial_stock?: number;
  minimum_stock?: number;
  purchase_price?: number | null;
  is_public?: boolean;
  price_is_public?: boolean;
  stock_status_is_public?: boolean;
}

export interface ProductVariantUpdatePayload {
  variant_label?: string;
  attributes?: Record<string, string | number | boolean>;
  sku?: string | null;
  price?: number;
  mrp?: number | null;
  is_default?: boolean;
  is_active?: boolean;
}

export interface Product {
  id: string;
  shop_id: string;
  category_id: string | null;
  category_name: string | null;
  name: string;
  slug: string;
  brand: string | null;
  description: string | null;
  is_active: boolean;
  min_price: number | string | null;
  max_price: number | string | null;
  total_stock: number | string;
  primary_image_url: string | null;
  variants: ProductVariant[];
  images: ProductImage[];
  created_at: string;
}

export interface ProductCreatePayload {
  name: string;
  category_id?: string | null;
  brand?: string | null;
  description?: string | null;
  is_active?: boolean;
  default_price?: number | null;
  default_mrp?: number | null;
  initial_stock?: number;
  variants?: ProductVariantCreatePayload[];
}

export interface ProductUpdatePayload {
  name?: string;
  category_id?: string | null;
  clear_category?: boolean;
  brand?: string | null;
  description?: string | null;
  is_active?: boolean;
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { token?: string } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const mergedHeaders = new Headers(headers);

  if (!(rest.body instanceof FormData) && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }
  if (token) {
    mergedHeaders.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: mergedHeaders,
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (typeof errData?.detail === "string") {
        message = errData.detail;
      } else if (Array.isArray(errData?.detail) && errData.detail[0]?.msg) {
        message = errData.detail[0].msg;
      }
    } catch {
      // keep default status error
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

// ---------- Business Types ----------

export function fetchBusinessTypes(): Promise<BusinessTypeItem[]> {
  return requestJson<BusinessTypeItem[]>("/catalogue/business-types");
}

// ---------- Shop Categories ----------

export function fetchShopCategories(
  shopId: string,
  includeInactive = false
): Promise<ShopCategory[]> {
  const qs = includeInactive ? "?include_inactive=true" : "";
  return requestJson<ShopCategory[]>(
    `/catalogue/shops/${shopId}/categories${qs}`
  );
}

export function createShopCategory(
  shopId: string,
  payload: ShopCategoryCreatePayload,
  token: string
): Promise<ShopCategory> {
  return requestJson<ShopCategory>(`/catalogue/shops/${shopId}/categories`, {
    method: "POST",
    body: JSON.stringify(payload),
    token,
  });
}

export function updateShopCategory(
  shopId: string,
  categoryId: string,
  payload: ShopCategoryUpdatePayload,
  token: string
): Promise<ShopCategory> {
  return requestJson<ShopCategory>(
    `/catalogue/shops/${shopId}/categories/${categoryId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }
  );
}

export function deleteShopCategory(
  shopId: string,
  categoryId: string,
  token: string
): Promise<{ status: string; category_id: string; uncategorized_products: number }> {
  return requestJson(
    `/catalogue/shops/${shopId}/categories/${categoryId}`,
    {
      method: "DELETE",
      token,
    }
  );
}

// ---------- Shop Products ----------

export function fetchShopProducts(
  shopId: string,
  params?: { categoryId?: string; q?: string; includeInactive?: boolean }
): Promise<Product[]> {
  const search = new URLSearchParams();
  if (params?.categoryId) search.set("category_id", params.categoryId);
  if (params?.q) search.set("q", params.q);
  if (params?.includeInactive) search.set("include_inactive", "true");
  const qs = search.toString() ? `?${search.toString()}` : "";

  return requestJson<Product[]>(`/catalogue/shops/${shopId}/products${qs}`);
}

export function fetchProductDetail(productId: string): Promise<Product> {
  return requestJson<Product>(`/catalogue/products/${productId}`);
}

export function createShopProduct(
  shopId: string,
  payload: ProductCreatePayload,
  token: string
): Promise<Product> {
  return requestJson<Product>(`/catalogue/shops/${shopId}/products`, {
    method: "POST",
    body: JSON.stringify(payload),
    token,
  });
}

export function updateShopProduct(
  shopId: string,
  productId: string,
  payload: ProductUpdatePayload,
  token: string
): Promise<Product> {
  return requestJson<Product>(
    `/catalogue/shops/${shopId}/products/${productId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }
  );
}

export function deleteShopProduct(
  shopId: string,
  productId: string,
  token: string
): Promise<{ status: string; product_id: string }> {
  return requestJson(`/catalogue/shops/${shopId}/products/${productId}`, {
    method: "DELETE",
    token,
  });
}

// ---------- Product Variants ----------

export function addProductVariant(
  shopId: string,
  productId: string,
  payload: ProductVariantCreatePayload,
  token: string
): Promise<ProductVariant> {
  return requestJson<ProductVariant>(
    `/catalogue/shops/${shopId}/products/${productId}/variants`,
    {
      method: "POST",
      body: JSON.stringify(payload),
      token,
    }
  );
}

export function updateProductVariant(
  shopId: string,
  productId: string,
  variantId: string,
  payload: ProductVariantUpdatePayload,
  token: string
): Promise<ProductVariant> {
  return requestJson<ProductVariant>(
    `/catalogue/shops/${shopId}/products/${productId}/variants/${variantId}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      token,
    }
  );
}

export function deleteProductVariant(
  shopId: string,
  productId: string,
  variantId: string,
  token: string
): Promise<{ status: string; variant_id: string }> {
  return requestJson(
    `/catalogue/shops/${shopId}/products/${productId}/variants/${variantId}`,
    {
      method: "DELETE",
      token,
    }
  );
}

// ---------- Product Images ----------

export function uploadProductImage(
  shopId: string,
  productId: string,
  file: File,
  token: string,
  options?: { variantId?: string | null; isPrimary?: boolean }
): Promise<ProductImage> {
  const formData = new FormData();
  formData.append("file", file);
  if (options?.variantId) {
    formData.append("variant_id", options.variantId);
  }
  formData.append("is_primary", String(Boolean(options?.isPrimary)));

  return requestJson<ProductImage>(
    `/catalogue/shops/${shopId}/products/${productId}/images`,
    {
      method: "POST",
      body: formData,
      token,
    }
  );
}

export function deleteProductImage(
  shopId: string,
  productId: string,
  imageId: string,
  token: string
): Promise<{ status: string; image_id: string }> {
  return requestJson(
    `/catalogue/shops/${shopId}/products/${productId}/images/${imageId}`,
    {
      method: "DELETE",
      token,
    }
  );
}