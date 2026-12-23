import Link from "next/link";
import { ArrowRight, Clock, MapPin, Package, Store } from "lucide-react";

import type { DiscoveryShop } from "@/features/discovery/types";

type ShopCardProps = {
  shop: DiscoveryShop;
};

export default function ShopCard({ shop }: ShopCardProps) {
  return (
    <article className="flex flex-col rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_3px_14px_rgba(12,62,32,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#cde2d3] hover:shadow-[0_10px_24px_rgba(12,62,32,0.08)]">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e9f6ec] text-[#067134]">
          <Store size={22} strokeWidth={1.9} />
        </div>

        <span
          className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${
            shop.isOpen
              ? "bg-[#e1f5e6] text-[#067134]"
              : "bg-[#f3f4f3] text-[#5c6860]"
          }`}
        >
          {shop.isOpen ? "Open now" : "Closed"}
        </span>
      </div>

      <h3 className="mt-4 text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
        {shop.name}
      </h3>
      <p className="mt-0.5 text-[12.5px] font-medium text-[#067134]">
        {shop.category}
      </p>

      <div className="mt-3 space-y-1.5 text-[12.5px] text-[#556259]">
        <p className="flex items-start gap-1.5">
          <MapPin size={14} className="mt-0.5 shrink-0 text-[#067134]" />
          <span>
            {shop.address} • {shop.distanceKm} km
          </span>
        </p>
        <p className="flex items-center gap-1.5">
          <Clock size={14} className="shrink-0 text-[#66736b]" />
          <span>{shop.timings}</span>
        </p>
        <p className="flex items-center gap-1.5">
          <Package size={14} className="shrink-0 text-[#66736b]" />
          <span>{shop.productCount} products listed</span>
        </p>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-1.5">
        {shop.featuredCategories.map((cat) => (
          <span
            key={cat}
            className="rounded-full bg-[#f4f8f5] px-2.5 py-0.5 text-[11px] font-medium text-[#3b4a41]"
          >
            {cat}
          </span>
        ))}
      </div>

      <div className="mt-auto pt-4">
        <Link
          href={`/shops/${shop.id}`}
          className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#067134] bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#067134] hover:text-white"
        >
          View shop
          <ArrowRight size={15} strokeWidth={2.2} />
        </Link>
      </div>
    </article>
  );
}