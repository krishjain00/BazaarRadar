import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ProductDetailClient from "@/features/products/ProductDetailClient";
import { getProductDetailById } from "@/features/products/productDetailData";
import type { ProductDetailView } from "@/features/products/productDetailTypes";
import { getNearbyOffers } from "@/lib/api/discovery";
import { DEFAULT_LOCATION, isUuid } from "@/lib/api/location";

type ProductPageProps = {
  params: Promise<{ productId: string }>;
};

async function resolveProductDetail(
  productId: string,
): Promise<ProductDetailView | null> {
  const mockMatch = getProductDetailById(productId);
  if (mockMatch) return mockMatch;

  if (!isUuid(productId)) return null;

  try {
    const allOffers = await getNearbyOffers({
      lat: DEFAULT_LOCATION.lat,
      lng: DEFAULT_LOCATION.lng,
      radius_km: 25,
    });

    const matching = allOffers.filter((o) => o.product_id === productId);
    if (matching.length === 0) return null;

    const first = matching[0];
    const offers = matching.map((o) => {
      const price = Math.round(Number(o.selling_price ?? 0));
      return {
        shopId: o.shop_id,
        variantId: o.variant_id,
        shopName: o.shop_name,
        addressShort: o.city,
        distanceKm: Number((o.distance_meters / 1000).toFixed(1)),
        closingTimeLabel: "Open till 9:30 PM",
        isOpen: true,
        price,
        mrp: Math.ceil((price * 1.08) / 5) * 5,
        availability: o.in_stock ? ("in_stock" as const) : ("low_stock" as const),
        phone: o.phone,
        updatedLabel: "Updated today",
      };
    });

    const validPrices = offers.map((o) => o.price).filter((p) => p > 0);
    const minPrice = validPrices.length > 0 ? Math.min(...validPrices) : 0;
    const maxPrice = validPrices.length > 0 ? Math.max(...validPrices) : 0;

    return {
      id: first.product_id,
      name: first.product_name,
      brand: first.brand ?? "Local Brand",
      description: `${first.brand ?? "Local"} ${first.product_name}`,
      packSize: first.variant_name ?? first.base_unit ?? "1 unit",
      chipCategory: "Groceries",
      sidebarCategory: "Staples & Grains",
      area: `${first.city}, Rajasthan`,
      mrp: Math.ceil((maxPrice * 1.08) / 5) * 5,
      minPrice,
      maxPrice,
      packAccent: "#067134",
      packLabel: first.product_name,
      updatedLabel: "Updated today",
      offers,
      similarProducts: [],
    };
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { productId } = await params;
  const product = await resolveProductDetail(productId);

  if (!product) {
    return {
      title: "Product Not Found | BazaarRadar",
    };
  }

  return {
    title: `${product.name} — Compare Nearby Prices | BazaarRadar`,
    description: `Compare ${product.name} prices (₹${product.minPrice} – ₹${product.maxPrice}) across ${product.offers.length} nearby shops in ${product.area}.`,
  };
}

export default async function ProductDetailPage({ params }: ProductPageProps) {
  const { productId } = await params;
  const product = await resolveProductDetail(productId);

  if (!product) {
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

  return <ProductDetailClient product={product} />;
}