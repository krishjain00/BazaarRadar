"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Apple,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Cookie,
  Home,
  MapPin,
  Milk,
  Search,
  ShoppingBasket,
  Sparkles,
} from "lucide-react";

import type {
  CategoryIconName,
  CategoryPageData,
  CategorySortMode,
} from "./types";

function CategoryEmblemIcon({ icon }: { icon: CategoryIconName }) {
  const props = { size: 28, strokeWidth: 1.9 };
  switch (icon) {
    case "milk":
      return <Milk {...props} />;
    case "apple":
      return <Apple {...props} />;
    case "cookie":
      return <Cookie {...props} />;
    case "sparkles":
      return <Sparkles {...props} />;
    case "home":
      return <Home {...props} />;
    default:
      return <ShoppingBasket {...props} />;
  }
}

export default function CategoryBrowseClient({
  data,
}: {
  data: CategoryPageData;
}) {
  const { category, allCategories, products, shops, availableAreas } = data;

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedArea, setSelectedArea] = useState<string>("all");
  const [activeSubcategory, setActiveSubcategory] = useState<string>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<CategorySortMode>("price_asc");

  // Only show subcategories that exist in config (and keep "All" first)
  const subcategoryOptions = useMemo(() => {
    const present = new Set(products.map((p) => p.subcategory));
    const ordered = category.subcategories.filter((sub) => present.has(sub));
    return ordered.length > 0 ? category.subcategories : [];
  }, [category.subcategories, products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    const list = products.filter((item) => {
      if (selectedArea !== "all" && item.area !== selectedArea) {
        return false;
      }

      if (
        activeSubcategory !== "all" &&
        item.subcategory !== activeSubcategory
      ) {
        return false;
      }

      if (inStockOnly && item.availability !== "in_stock") {
        return false;
      }

      if (q) {
        const matches =
          item.name.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.subcategory.toLowerCase().includes(q) ||
          item.nearestShopName.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") {
        if (a.minPrice <= 0 && b.minPrice <= 0) return 0;
        if (a.minPrice <= 0) return 1;
        if (b.minPrice <= 0) return -1;
        return a.minPrice - b.minPrice;
      }
      if (sortBy === "price_desc") return b.minPrice - a.minPrice;
      if (sortBy === "nearest") {
        return a.nearestDistanceKm - b.nearestDistanceKm;
      }
      return b.shopCount - a.shopCount;
    });
  }, [
    products,
    selectedArea,
    activeSubcategory,
    inStockOnly,
    searchTerm,
    sortBy,
  ]);

  const topShops = useMemo(() => {
    const filtered =
      selectedArea === "all"
        ? shops
        : shops.filter((s) => s.area === selectedArea);

    const pool = filtered.length > 0 ? filtered : shops;
    return [...pool]
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3);
  }, [shops, selectedArea]);

  const resetFilters = () => {
    setSearchTerm("");
    setSelectedArea("all");
    setActiveSubcategory("all");
    setInStockOnly(false);
  };

  return (
    <main className="bg-[#f8fbf9] pb-16 text-[#101813]">
      {/* SUBTLE MINT BREADCRUMB BAR */}
      <section className="border-b border-[#e4efe7] bg-[#eff8f1]">
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0d1410] transition hover:text-[#067134]"
          >
            <ArrowLeft size={15} strokeWidth={2.2} />
            Back to Explore
          </Link>

          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#5c6860]"
          >
            <Link href="/" className="transition hover:text-[#067134]">
              Home
            </Link>
            <span>/</span>
            <Link href="/search" className="transition hover:text-[#067134]">
              Categories
            </Link>
            <span>/</span>
            <span className="font-medium text-[#1c2620]">{category.name}</span>
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-[1140px] px-5 pt-7 sm:px-8">
        {/* CATEGORY HERO CARD */}
        <section className="rounded-[22px] border border-[#e3ece6] bg-white p-6 shadow-[0_6px_24px_rgba(12,62,32,0.04)] sm:p-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
            {/* Left Identity */}
            <div className="max-w-2xl">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-[#e9f6ec] text-[#067134]">
                  <CategoryEmblemIcon icon={category.icon} />
                </div>

                <div>
                  <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#0c130f] sm:text-[32px]">
                    {category.name}
                  </h1>

                  <span className="mt-2 inline-flex rounded-md bg-[#e1f5e6] px-2.5 py-0.5 text-[12px] font-semibold text-[#067134]">
                    {products.length}{" "}
                    {products.length === 1 ? "product" : "products"} •{" "}
                    {shops.length} nearby shops
                  </span>
                </div>
              </div>

              <p className="mt-4 text-[14.5px] leading-relaxed text-[#425047]">
                {category.description}
              </p>
            </div>

            {/* Right In-Category Search & Area Dropdown */}
            <div className="flex w-full flex-col gap-3 lg:w-[310px] lg:shrink-0">
              <div className="flex items-center gap-2 rounded-[10px] border border-[#dce4de] bg-white px-3.5 py-2.5 focus-within:border-[#067134]">
                <Search size={16} className="shrink-0 text-[#66736b]" />
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={`Search inside ${category.name}...`}
                  className="w-full min-w-0 bg-transparent text-[13.5px] text-[#101813] outline-none placeholder:text-[#7a877f]"
                />
              </div>

              <div className="relative">
                <MapPin
                  size={16}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#067134]"
                />
                <select
                  value={selectedArea}
                  onChange={(e) => setSelectedArea(e.target.value)}
                  aria-label="Filter by locality"
                  className="h-[42px] w-full cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white pl-9 pr-9 text-[13.5px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
                >
                  <option value="all">
                    {availableAreas[0] ?? "Malviya Nagar, Jaipur"} (All nearby)
                  </option>
                  {availableAreas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={15}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#556259]"
                />
              </div>
            </div>
          </div>

          {/* Quick Category Switcher Pills */}
          <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-[#edf2ee] pt-5">
            {allCategories.map((cat) => {
              const active = cat.slug === category.slug;
              return (
                <Link
                  key={cat.slug}
                  href={`/categories/${cat.slug}`}
                  className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                    active
                      ? "bg-[#067134] text-white"
                      : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                  }`}
                >
                  {cat.name}
                </Link>
              );
            })}
          </div>
        </section>

        {/* SUBCATEGORY & SORT FILTER BAR */}
        <section className="mt-5 flex flex-col justify-between gap-3 rounded-[16px] border border-[#e3ece6] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSubcategory("all")}
              className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                activeSubcategory === "all"
                  ? "bg-[#067134] text-white"
                  : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
              }`}
            >
              All {category.name}
            </button>

            {subcategoryOptions.map((sub) => {
              const active = activeSubcategory === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setActiveSubcategory(sub)}
                  className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                    active
                      ? "bg-[#067134] text-white"
                      : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                  }`}
                >
                  {sub}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setInStockOnly((prev) => !prev)}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                inStockOnly
                  ? "border border-[#067134] bg-[#e6f5ea] text-[#067134]"
                  : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
              }`}
            >
              In stock only
            </button>

            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CategorySortMode)}
                aria-label="Sort category products"
                className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-3.5 pr-8 text-[13px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
              >
                <option value="price_asc">Sort: Lowest price</option>
                <option value="price_desc">Sort: Highest price</option>
                <option value="nearest">Sort: Nearest shop</option>
                <option value="most_shops">Sort: Most nearby shops</option>
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#556259]"
              />
            </div>
          </div>
        </section>

        {/* 3-COLUMN PRODUCT GRID */}
        <section className="mt-6">
          {filteredProducts.length === 0 ? (
            <div className="rounded-[20px] border border-[#e3ece6] bg-white px-6 py-14 text-center">
              <p className="text-[16.5px] font-bold text-[#0d1410]">
                {products.length === 0
                  ? `No products listed in ${category.name} yet`
                  : `No products match your filters in ${category.name}`}
              </p>
              <p className="mt-1 text-[13.5px] text-[#556259]">
                {products.length === 0
                  ? "Check back soon as nearby shops add items to this category."
                  : "Try switching subcategories or clearing your search query."}
              </p>
              {products.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 rounded-[10px] bg-[#067134] px-5 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a]"
                >
                  Reset filters
                </button>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-[10px] bg-[#067134] px-5 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a]"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((item) => {
                const isInStock = item.availability === "in_stock";

                return (
                  <article
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-[18px] border border-[#e3ece6] bg-white shadow-[0_3px_14px_rgba(12,62,32,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#c8dfd0] hover:shadow-[0_10px_24px_rgba(12,62,32,0.08)]"
                  >
                    {/* Visual Area */}
                    <div className="relative flex h-[196px] items-center justify-center bg-[#f6f1e6] p-5">
                      <span
                        className={`absolute left-3.5 top-3.5 rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${
                          isInStock
                            ? "bg-[#e1f5e6] text-[#067134]"
                            : "bg-[#fef3d6] text-[#9a6310]"
                        }`}
                      >
                        {isInStock ? "In stock" : "Low stock"}
                      </span>

                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-36 w-36 object-contain transition duration-200 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-[138px] w-[108px] flex-col items-center justify-between rounded-xl border border-black/10 bg-white p-3 shadow-[0_8px_18px_rgba(0,0,0,0.08)] transition duration-200 group-hover:scale-[1.03]">
                          <div className="flex w-full items-center justify-between">
                            <span
                              className="h-1.5 w-8 rounded-full opacity-80"
                              style={{ backgroundColor: item.packAccent }}
                            />
                            <span className="flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border border-[#067134]">
                              <span className="h-1.5 w-1.5 rounded-full bg-[#067134]" />
                            </span>
                          </div>

                          <div
                            className="my-2 flex w-full flex-1 flex-col items-center justify-center rounded-lg px-2 py-2.5 text-center"
                            style={{ backgroundColor: `${item.packAccent}15` }}
                          >
                            <span
                              className="text-[9px] font-bold uppercase tracking-wider"
                              style={{ color: item.packAccent }}
                            >
                              {item.brand}
                            </span>
                            <span className="mt-1 text-[11px] font-extrabold leading-tight text-[#141d17]">
                              {item.packLabel}
                            </span>
                          </div>

                          <span className="text-[10px] font-semibold text-[#5c6860]">
                            {item.packSize}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Product Info */}
                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <h2 className="line-clamp-2 text-[15.5px] font-bold leading-[1.35] text-[#0d1410]">
                        {item.name}
                      </h2>

                      <p className="mt-1 text-[12.5px] text-[#5c6860]">
                        {item.brand} • {item.subcategory}
                      </p>

                      <div className="mt-2.5 flex flex-wrap items-baseline gap-2">
                        <span className="text-[17px] font-extrabold text-[#0c130f]">
                          {item.minPrice <= 0
                            ? "Price on enquiry"
                            : item.minPrice === item.maxPrice
                              ? `₹${item.minPrice}`
                              : `₹${item.minPrice} – ₹${item.maxPrice}`}
                        </span>
                        {item.mrp > item.minPrice && (
                          <span className="text-[12.5px] text-[#6d7a72] line-through">
                            MRP ₹{item.mrp}
                          </span>
                        )}
                      </div>

                      <div className="mt-2 space-y-0.5 text-[12px] text-[#556259]">
                        <p>
                          Available at {item.shopCount} nearby{" "}
                          {item.shopCount === 1 ? "shop" : "shops"}
                        </p>
                        <p className="text-[#425047]">
                          {item.nearestShopName} • {item.nearestDistanceKm} km
                        </p>
                      </div>

                      <div className="mt-auto pt-4">
                        <Link
                          href={`/products/${item.id}`}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#067134] bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#067134] hover:text-white"
                        >
                          Compare prices
                          <ArrowRight size={15} strokeWidth={2.2} />
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* TOP NEARBY SHOPS FOR THIS CATEGORY */}
        {topShops.length > 0 && (
          <section className="mt-12">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[19px] font-extrabold tracking-[-0.02em] text-[#0c130f] sm:text-[21px]">
                Top nearby shops for {category.name}
              </h2>

              <Link
                href="/search?type=shops"
                className="inline-flex items-center gap-1 text-[13.5px] font-semibold text-[#067134] transition hover:underline"
              >
                View all shops
                <ArrowRight size={15} />
              </Link>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {topShops.map((shop) => (
                <Link
                  key={shop.id}
                  href={`/shops/${shop.id}`}
                  className="group flex items-center justify-between gap-3 rounded-[16px] border border-[#e3ece6] bg-white p-4 shadow-[0_3px_12px_rgba(12,62,32,0.03)] transition hover:-translate-y-0.5 hover:border-[#b7d6c2] hover:shadow-[0_10px_22px_rgba(12,62,32,0.07)]"
                >
                  <div className="min-w-0">
                    <h3 className="truncate text-[15px] font-bold text-[#0d1410] group-hover:text-[#067134]">
                      {shop.name}
                    </h3>
                    <p className="mt-0.5 truncate text-[12px] text-[#5c6860]">
                      {shop.addressShort} • {shop.distanceKm} km •{" "}
                      {shop.productCount} items
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${
                      shop.isOpen
                        ? "bg-[#e1f5e6] text-[#067134]"
                        : "bg-[#f1f3f2] text-[#556259]"
                    }`}
                  >
                    {shop.isOpen ? "Open now" : "Closed"}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}