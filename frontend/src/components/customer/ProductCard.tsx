import Link from "next/link";
import { ArrowRight, Store } from "lucide-react";

import type { DiscoveryProduct } from "@/features/discovery/types";

type ProductCardProps = {
  product: DiscoveryProduct;
};

export default function ProductCard({ product }: ProductCardProps) {
  const isInStock = product.availability === "in_stock";

  return (
    <article className="group flex flex-col overflow-hidden rounded-[18px] border border-[#e6ede8] bg-white shadow-[0_3px_14px_rgba(12,62,32,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#cde2d3] hover:shadow-[0_10px_24px_rgba(12,62,32,0.08)]">
      {/* Product Visual Area */}
      <div className="relative flex h-[196px] items-center justify-center bg-[#f6f1e6] p-5">
        <span
          className={`absolute left-3.5 top-3.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${
            isInStock
              ? "bg-[#e1f5e6] text-[#067134]"
              : "bg-[#fef3dc] text-[#9a6310]"
          }`}
        >
          {isInStock ? "In stock" : "Low stock"}
        </span>

        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-36 w-36 object-contain transition duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-[138px] w-[108px] flex-col items-center justify-between rounded-xl border border-black/10 bg-white p-3 shadow-[0_8px_18px_rgba(0,0,0,0.08)] transition duration-200 group-hover:scale-[1.03]">
            <div className="flex w-full items-center justify-between">
              <span
                className="h-1.5 w-8 rounded-full opacity-80"
                style={{ backgroundColor: product.packAccent }}
              />
              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border border-[#067134]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#067134]" />
              </span>
            </div>

            <div
              className="flex w-full flex-1 flex-col items-center justify-center rounded-lg px-2 py-2.5 text-center my-2"
              style={{ backgroundColor: `${product.packAccent}15` }}
            >
              <span
                className="text-[9px] font-bold uppercase tracking-wider"
                style={{ color: product.packAccent }}
              >
                {product.brand}
              </span>
              <span className="mt-1 text-[11px] font-extrabold leading-tight text-[#141d17]">
                {product.packLabel}
              </span>
            </div>

            <span className="text-[10px] font-semibold text-[#5c6860]">
              {product.packSize}
            </span>
          </div>
        )}
      </div>

      {/* Product Details */}
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="line-clamp-2 text-[15.5px] font-bold leading-[1.35] tracking-[-0.015em] text-[#0d1410]">
          {product.name}
        </h3>

        <p className="mt-1.5 text-[15px] font-extrabold text-[#101813]">
          ₹{product.minPrice} – ₹{product.maxPrice}
        </p>

        <p className="mt-1 text-[12.5px] text-[#556259]">
          Available at {product.shopCount} nearby shops
        </p>

        <div className="mt-1.5 flex items-center gap-1.5 text-[12px] text-[#5c6860]">
          <Store size={13} className="shrink-0 text-[#66736b]" />
          <span className="truncate">
            {product.nearestShopName} • {product.distanceKm} km
          </span>
        </div>

        <div className="mt-auto pt-4">
          <Link
            href={`/products/${product.id}`}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#067134] bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#067134] hover:text-white"
          >
            Compare prices
            <ArrowRight size={15} strokeWidth={2.2} />
          </Link>
        </div>
      </div>
    </article>
  );
}