import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ProductDetailClient, {
  type LiveProductMeta,
} from "@/features/products/ProductDetailClient";
import { getProductDetailById } from "@/features/products/productDetailData";
import type { ProductDetailView } from "@/features/products/productDetailTypes";
import { fetchProductDetail, resolveMediaUrl } from "@/lib/api/catalogue";
import { DEFAULT_LOCATION, isUuid } from "@/lib/api/location";
import { getNearbyShops } from "@/lib/api/shops";

type ProductPageProps = {
  params: Promise<{ productId: string }>;
};

interface ResolvedProductPage {
  product: ProductDetailView;
  liveProductMeta?: LiveProductMeta;
}

function toNum(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

async function resolveProductDetail(
  productId: string,
): Promise<ResolvedProductPage | null> {
  const mockMatch = getProductDetailById(productId);
  if (mockMatch) return { product: mockMatch };

  if (!isUuid(productId)) return null;

  try {
    const [prod, nearbyShops] = await Promise.all([
      fetchProductDetail(productId),
      getNearbyShops({
        lat: DEFAULT_LOCATION.lat,
        lng: DEFAULT_LOCATION.lng,
        radius_km: 25,
      }).catch(() => []),
    ]);

    const shop = nearbyShops.find((s) => s.id === prod.shop_id);
    const activeVariants = prod.variants.filter((v) => v.is_active);
    const variantsForDisplay =
      activeVariants.length > 0 ? activeVariants : prod.variants;

    const mappedVariants = variantsForDisplay.map((v) => {
      const stock = Math.max(0, Math.floor(toNum(v.stock_quantity)));
      return {
        id: v.id,
        label: v.variant_label,
        attributes: v.attributes ?? {},
        price: Math.round(toNum(v.price)),
        mrp: v.mrp != null ? Math.round(toNum(v.mrp)) : null,
        stockQuantity: stock,
        inStock: stock > 0,
        sku: v.sku,
      };
    });

    const mappedImages = prod.images
      .map((img) => ({
        id: img.id,
        url: resolveMediaUrl(img.image_url) ?? "",
        variantId: img.variant_id,
        isPrimary: img.is_primary,
      }))
      .filter((img) => Boolean(img.url));

    const minPrice = Math.round(
      toNum(prod.min_price ?? mappedVariants[0]?.price ?? 0),
    );
    const maxPrice = Math.round(toNum(prod.max_price ?? minPrice));
    const mrp = Math.max(
      maxPrice,
      ...mappedVariants.map((v) => v.mrp ?? v.price),
    );

    const shopName = shop?.name ?? "Local Shop";
    const shopCity = shop?.city ?? "Jaipur";
    const shopState = shop?.state ?? "Rajasthan";
    const shopAddress = shop
      ? `${shop.address_line}, ${shop.city}`
      : `${shopCity}, ${shopState}`;
    const distanceKm = shop
      ? Number((shop.distance_meters / 1000).toFixed(1))
      : 0;
    const isOpen = shop
      ? shop.status === "ACTIVE" || shop.status === "APPROVED"
      : true;
    const shopPhone = shop?.phone ?? "";

    const primaryOffer = {
      shopId: prod.shop_id,
      variantId: mappedVariants[0]?.id,
      shopName,
      addressShort: shopCity,
      distanceKm,
      closingTimeLabel: "Open till 9:30 PM",
      isOpen,
      price: minPrice,
      mrp,
      availability:
        toNum(prod.total_stock) > 0
          ? ("in_stock" as const)
          : ("low_stock" as const),
      phone: shopPhone,
      updatedLabel: "Live inventory",
    };

    const liveProductMeta: LiveProductMeta = {
      shopId: prod.shop_id,
      shopName,
      shopAddress,
      shopCity,
      shopPhone,
      distanceKm,
      isOpen,
      categoryName: prod.category_name,
      images: mappedImages,
      variants: mappedVariants,
    };

    return {
      product: {
        id: prod.id,
        name: prod.name,
        brand: prod.brand ?? shopName,
        description: prod.description ?? `${prod.name} available at ${shopName}.`,
        packSize: mappedVariants[0]?.label ?? "Standard",
        chipCategory: "Groceries",
        sidebarCategory: prod.category_name ?? "General",
        area: `${shopCity}, ${shopState}`,
        mrp,
        minPrice,
        maxPrice,
        packAccent: "#067134",
        packLabel: prod.name,
        imageUrl: mappedImages[0]?.url,
        updatedLabel: "Live inventory",
        offers: [primaryOffer],
        similarProducts: [],
      },
      liveProductMeta,
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { productId } = await params;
  const resolved = await resolveProductDetail(productId);

  if (!resolved) {
    return {
      title: "Product Not Found | BazaarRadar",
    };
  }

  const { product, liveProductMeta } = resolved;

  return {
    title: liveProductMeta
      ? `${product.name} at ${liveProductMeta.shopName} | BazaarRadar`
      : `${product.name} — Compare Nearby Prices | BazaarRadar`,
    description: `Check live prices (₹${product.minPrice}${product.maxPrice > product.minPrice ? ` – ₹${product.maxPrice}` : ""}) and available variants for ${product.name} in ${product.area}.`,
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { productId } = await params;
  const resolved = await resolveProductDetail(productId);

  if (!resolved) {
    return (
      <main className="mx-auto max-w-[1140px] px-5 py-20 text-center sm:px-8">
        <h1 className="text-[26px] font-extrabold text-[#0c130f]">
          Product not found
        </h1>
        <p className="mt-2 text-[14.5px] text-[#556259]">
          This product may have been removed or is not listed in your area yet.
        </p>
        <Link
          href="/search"
          className="mt-6 inline-flex items-center gap-2 rounded-[10px] bg-[#067134] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
        >
          <ArrowLeft size={16} />
          Back to Explore
        </Link>
      </main>
    );
  }

  return (
    <ProductDetailClient
      product={resolved.product}
      liveProductMeta={resolved.liveProductMeta}
    />
  );
}