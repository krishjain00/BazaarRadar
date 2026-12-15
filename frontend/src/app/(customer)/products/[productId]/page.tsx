import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import ProductDetailClient from "@/features/products/ProductDetailClient";
import { getProductDetailById } from "@/features/products/productDetailData";

type ProductPageProps = {
  params: Promise<{ productId: string }>;
};

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { productId } = await params;
  const product = getProductDetailById(productId);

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
  const product = getProductDetailById(productId);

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