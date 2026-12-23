"use client";
import { useLiveDiscovery } from "./useLiveDiscovery";
import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

import ProductCard from "@/components/customer/ProductCard";
import ShopCard from "@/components/customer/ShopCard";
import {
  AREAS,
  MOCK_PRODUCTS,
  MOCK_SHOPS,
  SIDEBAR_CATEGORIES,
  TOP_CATEGORY_CHIPS,
} from "./mockData";
import type {
  DistanceFilter,
  SearchViewMode,
  SidebarCategory,
  SortOption,
  TopCategoryChip,
} from "./types";

const ITEMS_PER_PAGE = 6;

export default function ExploreClient() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialQuery = searchParams.get("q") ?? "";
  const initialAreaParam = searchParams.get("area") ?? "";
  const initialArea =
    AREAS.find((a) =>
      a.toLowerCase().includes(initialAreaParam.toLowerCase()),
    ) ?? "Malviya Nagar, Jaipur";
  const initialMode: SearchViewMode =
    searchParams.get("type") === "shops" ? "shops" : "products";

  const [queryInput, setQueryInput] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [selectedArea, setSelectedArea] = useState<string>(initialArea);
  const [viewMode, setViewMode] = useState<SearchViewMode>(initialMode);
  const [activeChip, setActiveChip] = useState<TopCategoryChip>("All");

  // Sidebar Filters
  const [inStockOnly, setInStockOnly] = useState(true);
  const [includeLowStock, setIncludeLowStock] = useState(false);
  const [minPrice, setMinPrice] = useState<number>(0);
  const [maxPrice, setMaxPrice] = useState<number>(1000);
  const [selectedSidebarCategories, setSelectedSidebarCategories] = useState<
    SidebarCategory[]
  >([]);
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilter>("all");
  const [sortBy, setSortBy] = useState<SortOption>("price_asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const { liveProducts, liveShops } = useLiveDiscovery({
    selectedArea,
    appliedQuery,
  });

  const allProducts = useMemo(
    () => [...liveProducts, ...MOCK_PRODUCTS],
    [liveProducts],
  );

  const allShops = useMemo(
    () => [...liveShops, ...MOCK_SHOPS],
    [liveShops],
  );

  const shortAreaLabel =
    selectedArea === "All areas"
      ? "Jaipur"
      : selectedArea.split(",")[0].trim();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(queryInput.trim());
    setCurrentPage(1);

    const params = new URLSearchParams();
    if (queryInput.trim()) params.set("q", queryInput.trim());
    if (selectedArea && selectedArea !== "All areas") {
      params.set("area", selectedArea);
    }
    if (viewMode === "shops") params.set("type", "shops");

    const qs = params.toString();
    router.replace(qs ? `/search?${qs}` : "/search", { scroll: false });
  };

  const handleViewSwitch = (mode: SearchViewMode) => {
    setViewMode(mode);
    setCurrentPage(1);
    const params = new URLSearchParams(searchParams.toString());
    if (mode === "shops") {
      params.set("type", "shops");
    } else {
      params.delete("type");
    }
    const qs = params.toString();
    router.replace(qs ? `/search?${qs}` : "/search", { scroll: false });
  };

  const toggleSidebarCategory = (category: SidebarCategory) => {
    setCurrentPage(1);
    setSelectedSidebarCategories((prev) =>
      prev.includes(category)
        ? prev.filter((item) => item !== category)
        : [...prev, category],
    );
  };

  const clearAllFilters = () => {
    setQueryInput("");
    setAppliedQuery("");
    setActiveChip("All");
    setInStockOnly(false);
    setIncludeLowStock(false);
    setMinPrice(0);
    setMaxPrice(1000);
    setSelectedSidebarCategories([]);
    setDistanceFilter("all");
    setSortBy("price_asc");
    setCurrentPage(1);
  };

  const filteredProducts = useMemo(() => {
    const q = appliedQuery.toLowerCase();

    const list = allProducts.filter((product) => {
      if (
        selectedArea !== "All areas" &&
        product.area.toLowerCase() !== selectedArea.toLowerCase()
      ) {
        return false;
      }

      if (q) {
        const matchesQuery =
          product.name.toLowerCase().includes(q) ||
          product.brand.toLowerCase().includes(q) ||
          product.chipCategory.toLowerCase().includes(q) ||
          product.sidebarCategory.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      if (activeChip !== "All" && product.chipCategory !== activeChip) {
        return false;
      }

      if (inStockOnly && !includeLowStock && product.availability !== "in_stock") {
        return false;
      }
      if (!inStockOnly && includeLowStock && product.availability !== "low_stock") {
        return false;
      }

      if (product.minPrice < minPrice) return false;
      if (maxPrice < 1000 && product.minPrice > maxPrice) return false;

      if (
        selectedSidebarCategories.length > 0 &&
        !selectedSidebarCategories.includes(product.sidebarCategory)
      ) {
        return false;
      }

      if (distanceFilter === "2" && product.distanceKm > 2) return false;
      if (distanceFilter === "5" && product.distanceKm > 5) return false;

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") return a.minPrice - b.minPrice;
      if (sortBy === "price_desc") return b.minPrice - a.minPrice;
      if (sortBy === "distance_asc") return a.distanceKm - b.distanceKm;
      return b.shopCount - a.shopCount;
    });
  }, [
    allProducts,
    appliedQuery,
    selectedArea,
    activeChip,
    inStockOnly,
    includeLowStock,
    minPrice,
    maxPrice,
    selectedSidebarCategories,
    distanceFilter,
    sortBy,
  ]);

  const filteredShops = useMemo(() => {
    const q = appliedQuery.toLowerCase();

    return allShops.filter((shop) => {
      if (
        selectedArea !== "All areas" &&
        shop.area.toLowerCase() !== selectedArea.toLowerCase()
      ) {
        return false;
      }

      if (q) {
        const matchesQuery =
          shop.name.toLowerCase().includes(q) ||
          shop.category.toLowerCase().includes(q) ||
          shop.featuredCategories.some((c) => c.toLowerCase().includes(q));
        if (!matchesQuery) return false;
      }

      if (
        activeChip !== "All" &&
        !shop.featuredCategories.includes(activeChip)
      ) {
        return false;
      }

      if (distanceFilter === "2" && shop.distanceKm > 2) return false;
      if (distanceFilter === "5" && shop.distanceKm > 5) return false;

      return true;
    }).sort((a, b) => a.distanceKm - b.distanceKm);
  }, [allShops,appliedQuery, selectedArea, activeChip, distanceFilter]);

  const activeItemsCount =
    viewMode === "products" ? filteredProducts.length : filteredShops.length;
  const totalPages = Math.max(1, Math.ceil(activeItemsCount / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedProducts = filteredProducts.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );
  const paginatedShops = filteredShops.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE,
  );

  const filterSidebarContent = (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-[#edf1ee] pb-3.5">
        <h2 className="text-[17px] font-bold text-[#0d1410]">Filters</h2>
        <button
          type="button"
          onClick={clearAllFilters}
          className="text-[13px] font-semibold text-[#067134] transition hover:underline"
        >
          Clear all
        </button>
      </div>

      {/* Availability */}
      <div className="border-b border-[#edf1ee] pb-5">
        <h3 className="text-[14px] font-semibold text-[#1c2620]">
          Availability
        </h3>
        <div className="mt-3 space-y-2.5">
          <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-[#28342d]">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
                setCurrentPage(1);
              }}
              className="h-4 w-4 rounded border-[#c4d3c9] accent-[#067134]"
            />
            <span>In stock only</span>
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-[#28342d]">
            <input
              type="checkbox"
              checked={includeLowStock}
              onChange={(e) => {
                setIncludeLowStock(e.target.checked);
                setCurrentPage(1);
              }}
              className="h-4 w-4 rounded border-[#c4d3c9] accent-[#067134]"
            />
            <span>Low stock</span>
          </label>
        </div>
      </div>

      {/* Price Range */}
      <div className="border-b border-[#edf1ee] pb-5">
        <h3 className="text-[14px] font-semibold text-[#1c2620]">
          Price Range (₹)
        </h3>

        <div className="mt-3 flex items-center gap-2">
          <div className="flex-1">
            <span className="mb-1 block text-[11px] text-[#66736b]">Min</span>
            <div className="flex items-center rounded-lg border border-[#dce4de] bg-white px-2.5 py-1.5">
              <span className="text-[13px] text-[#556259]">₹</span>
              <input
                type="number"
                min={0}
                max={maxPrice}
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(Math.max(0, Number(e.target.value) || 0));
                  setCurrentPage(1);
                }}
                className="ml-1 w-full bg-transparent text-[13px] text-[#101813] outline-none"
              />
            </div>
          </div>

          <span className="mt-5 text-[12px] text-[#66736b]">to</span>

          <div className="flex-1">
            <span className="mb-1 block text-[11px] text-[#66736b]">Max</span>
            <div className="flex items-center rounded-lg border border-[#dce4de] bg-white px-2.5 py-1.5">
              <span className="text-[13px] text-[#556259]">₹</span>
              <input
                type="number"
                min={minPrice}
                max={2000}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(Math.max(minPrice, Number(e.target.value) || 1000));
                  setCurrentPage(1);
                }}
                className="ml-1 w-full bg-transparent text-[13px] text-[#101813] outline-none"
              />
            </div>
          </div>
        </div>

        <input
          type="range"
          min={50}
          max={1000}
          step={10}
          value={maxPrice}
          aria-label="Maximum price"
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setCurrentPage(1);
          }}
          className="mt-4 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-[#d4eadb] accent-[#067134]"
        />
      </div>

      {/* Categories */}
      <div className="border-b border-[#edf1ee] pb-5">
        <h3 className="text-[14px] font-semibold text-[#1c2620]">Categories</h3>
        <div className="mt-3 space-y-2.5">
          {SIDEBAR_CATEGORIES.map((category) => (
            <label
              key={category}
              className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-[#28342d]"
            >
              <input
                type="checkbox"
                checked={selectedSidebarCategories.includes(category)}
                onChange={() => toggleSidebarCategory(category)}
                className="h-4 w-4 rounded border-[#c4d3c9] accent-[#067134]"
              />
              <span>{category}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Distance */}
      <div>
        <h3 className="text-[14px] font-semibold text-[#1c2620]">Distance</h3>
        <div className="mt-3 space-y-2.5">
          {[
            { value: "2" as DistanceFilter, label: "Within 2 km" },
            { value: "5" as DistanceFilter, label: "Within 5 km" },
            { value: "all" as DistanceFilter, label: "All areas" },
          ].map((option) => (
            <label
              key={option.value}
              className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-[#28342d]"
            >
              <input
                type="radio"
                name="distance"
                checked={distanceFilter === option.value}
                onChange={() => {
                  setDistanceFilter(option.value);
                  setCurrentPage(1);
                }}
                className="h-4 w-4 accent-[#067134]"
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <main className="bg-white">
      {/* TOP MINT SEARCH HEADER */}
      <section className="border-b border-[#e5efe8] bg-[linear-gradient(180deg,#e4f5ea_0%,#eef9f1_55%,#f6fcf8_100%)] pb-7 pt-9 sm:pb-8 sm:pt-11">
        <div className="mx-auto max-w-[1140px] px-5 sm:px-8">
          <h1 className="text-center text-[32px] font-extrabold tracking-[-0.03em] text-[#0c130f] sm:text-[40px]">
            {viewMode === "products"
              ? "Explore nearby products"
              : "Explore nearby shops"}
          </h1>

          {/* SEARCH BAR */}
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto mt-6 flex max-w-[820px] flex-col gap-3 rounded-[20px] border border-[#e3ede6] bg-white p-2.5 shadow-[0_12px_34px_rgba(12,62,32,0.08)] sm:flex-row sm:items-center sm:p-3"
          >
            <div className="flex flex-1 flex-col divide-y divide-[#e8eeea] rounded-xl border border-[#e6ece8] bg-white sm:flex-row sm:items-center sm:divide-x sm:divide-y-0 sm:rounded-full">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 px-4 py-2.5">
                <Search
                  size={18}
                  className="shrink-0 text-[#66736b]"
                  strokeWidth={2}
                />
                <input
                  type="search"
                  value={queryInput}
                  onChange={(e) => setQueryInput(e.target.value)}
                  placeholder="Search products, brands or categories"
                  className="w-full min-w-0 bg-transparent text-[14px] text-[#101813] outline-none placeholder:text-[#6f7b73]"
                />
              </div>

              <div className="relative flex items-center gap-2 px-4 py-2.5 sm:w-[235px]">
                <MapPin
                  size={17}
                  className="shrink-0 text-[#067134]"
                  strokeWidth={2}
                />
                <select
                  value={selectedArea}
                  onChange={(e) => {
                    setSelectedArea(e.target.value);
                    setCurrentPage(1);
                  }}
                  aria-label="Choose your area"
                  className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-[14px] font-medium text-[#1c2620] outline-none"
                >
                  {AREAS.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-4 text-[#4f5c54]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="h-[46px] shrink-0 rounded-[10px] bg-[#067134] px-8 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
            >
              Search
            </button>
          </form>

          {/* VIEW TOGGLE + CATEGORY PILL CHIPS */}
          <div className="mt-7 flex flex-wrap items-center gap-3">
            {/* Segmented Toggle */}
            <div className="inline-flex items-center rounded-full border border-[#dce8e0] bg-white p-1 shadow-[0_2px_8px_rgba(12,62,32,0.04)]">
              <button
                type="button"
                onClick={() => handleViewSwitch("products")}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  viewMode === "products"
                    ? "bg-[#067134] text-white"
                    : "text-[#334038] hover:text-[#067134]"
                }`}
              >
                Products ({filteredProducts.length})
              </button>
              <button
                type="button"
                onClick={() => handleViewSwitch("shops")}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  viewMode === "shops"
                    ? "bg-[#067134] text-white"
                    : "text-[#334038] hover:text-[#067134]"
                }`}
              >
                Nearby Shops ({filteredShops.length})
              </button>
            </div>

            {/* Category Chips */}
            <div className="flex flex-wrap items-center gap-2">
              {TOP_CATEGORY_CHIPS.map((chip) => {
                const isActive = activeChip === chip;
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      setActiveChip(chip);
                      setCurrentPage(1);
                    }}
                    className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition ${
                      isActive
                        ? "bg-[#067134] text-white shadow-xs"
                        : "border border-[#dce8e0] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                    }`}
                  >
                    {chip}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* MAIN CONTENT: SIDEBAR + RESULTS */}
      <section className="mx-auto max-w-[1140px] px-5 py-8 sm:px-8">
        {/* Mobile Filter Trigger */}
        <div className="mb-5 flex items-center justify-between lg:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="inline-flex items-center gap-2 rounded-lg border border-[#dce4de] bg-white px-3.5 py-2 text-[13.5px] font-semibold text-[#1c2620]"
          >
            {mobileFiltersOpen ? <X size={16} /> : <SlidersHorizontal size={16} />}
            {mobileFiltersOpen ? "Hide Filters" : "Filters"}
          </button>

          <span className="text-[13px] text-[#556259]">
            {activeItemsCount}{" "}
            {viewMode === "products" ? "products" : "shops"} found
          </span>
        </div>

        {mobileFiltersOpen && (
          <div className="mb-7 rounded-2xl border border-[#e6ede8] bg-[#fcfdfb] p-5 lg:hidden">
            {filterSidebarContent}
          </div>
        )}

        <div className="flex flex-col gap-8 lg:flex-row">
          {/* Desktop Left Sidebar */}
          <aside className="hidden w-[235px] shrink-0 border-r border-[#edf1ee] pr-6 lg:block">
            {filterSidebarContent}
          </aside>

          {/* Right Results Area */}
          <div className="min-w-0 flex-1">
            {/* Results Header Bar */}
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[14px] text-[#39453e]">
                Showing{" "}
                <span className="font-semibold text-[#0d1410]">
                  {activeItemsCount}
                </span>{" "}
                {viewMode === "products" ? "products" : "nearby shops"} in{" "}
                <span className="font-medium text-[#0d1410]">
                  {shortAreaLabel}
                </span>
              </p>

              {viewMode === "products" && (
                <div className="relative w-fit">
                  <select
                    value={sortBy}
                    onChange={(e) => {
                      setSortBy(e.target.value as SortOption);
                      setCurrentPage(1);
                    }}
                    aria-label="Sort products"
                    className="cursor-pointer appearance-none rounded-lg border border-[#dce4de] bg-white py-2 pl-3.5 pr-9 text-[13.5px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
                  >
                    <option value="price_asc">Sort by: Lowest price</option>
                    <option value="price_desc">Sort by: Highest price</option>
                    <option value="distance_asc">Sort by: Nearest shop</option>
                    <option value="shops_desc">Sort by: Most shops</option>
                  </select>
                  <ChevronDown
                    size={15}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#4f5c54]"
                  />
                </div>
              )}
            </div>

            {/* Results Grid */}
            {activeItemsCount === 0 ? (
              <div className="rounded-2xl border border-[#e6ede8] bg-[#f8fbf9] px-6 py-14 text-center">
                <p className="text-[17px] font-bold text-[#0d1410]">
                  No matching {viewMode === "products" ? "products" : "shops"}{" "}
                  found
                </p>
                <p className="mt-1.5 text-[14px] text-[#556259]">
                  Try clearing a filter or searching in all areas.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="mt-5 rounded-lg bg-[#067134] px-5 py-2.5 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a]"
                >
                  Reset filters
                </button>
              </div>
            ) : viewMode === "products" ? (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {paginatedProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                {paginatedShops.map((shop) => (
                  <ShopCard key={shop.id} shop={shop} />
                ))}
              </div>
            )}

            {/* Pagination */}
            {activeItemsCount > 0 && (
              <div className="mt-10 flex items-center justify-center gap-4 text-[13.5px] text-[#4b574f]">
                <span>
                  Page {safePage} of {totalPages}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#334038] transition hover:border-[#dce4de] hover:bg-[#f4f8f5] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronLeft size={16} />
                  </button>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    aria-label="Next page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#334038] transition hover:border-[#dce4de] hover:bg-[#f4f8f5] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronRight size={16} />
                  </button>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    aria-label="Last page"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-[#334038] transition hover:border-[#dce4de] hover:bg-[#f4f8f5] disabled:cursor-not-allowed disabled:opacity-35"
                  >
                    <ChevronsRight size={16} />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}