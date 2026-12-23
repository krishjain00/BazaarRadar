"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Phone,
  Search,
  Send,
  Store,
  X,
} from "lucide-react";

import { ApiError } from "@/lib/api/client";
import { createEnquiry } from "@/lib/api/enquiries";
import { isUuid } from "@/lib/api/location";

import type { TopCategoryChip } from "@/features/discovery/types";
import { getAuthSession } from "@/lib/auth/session";
import type { ShopProductSort, ShopStorefrontView } from "./storefrontTypes";

export interface StorefrontCategoryTab {
  id: string;
  name: string;
  count: number;
}

export interface StorefrontVariantChip {
  id: string;
  label: string;
  price: number;
  mrp: number | null;
  inStock: boolean;
}

export interface StorefrontProductMeta {
  categoryId: string | null;
  categoryName: string | null;
  maxPrice: number;
  totalStock: number;
  variants: StorefrontVariantChip[];
}

const LEGACY_CATEGORY_TABS: TopCategoryChip[] = [
  "All",
  "Groceries",
  "Dairy",
  "Snacks",
  "Household",
  "Personal Care",
];

export default function ShopStorefrontClient({
  shop,
  customCategories,
  productMeta,
}: {
  shop: ShopStorefrontView;
  customCategories?: StorefrontCategoryTab[];
  productMeta?: Record<string, StorefrontProductMeta>;
}) {
  const isLiveShopCatalogue = Boolean(productMeta);

  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("ALL");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<ShopProductSort>("price_asc");

  // Enquiry Modal state
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const [enquiryMode, setEnquiryMode] = useState<"general" | "custom">(
    "general",
  );
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [enquiryMessage, setEnquiryMessage] = useState("");
  const [enquiryError, setEnquiryError] = useState<string | null>(null);
  const [isSendingEnquiry, setIsSendingEnquiry] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const session = getAuthSession();
    if (session?.email) {
      const derived = session.email
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      setCustomerName(derived);
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const openEnquiry = (mode: "general" | "custom") => {
    setEnquiryMode(mode);
    setEnquiryError(null);
    setEnquiryMessage(
      mode === "custom"
        ? `Hi ${shop.name}, I'm looking for an item not listed on your storefront. Do you have it in stock?`
        : `Hi ${shop.name}, I'd like to check item availability and prices today.`,
    );
    setEnquiryOpen(true);
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim() || !enquiryMessage.trim()) {
      setEnquiryError("Please enter your name, phone number, and message.");
      return;
    }

    setEnquiryError(null);
    setIsSendingEnquiry(true);

    try {
      if (isUuid(shop.id)) {
        await createEnquiry({
          shop_id: shop.id,
          variant_id: null,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          message: enquiryMessage.trim(),
        });
      }

      setEnquiryOpen(false);
      showToast(`Enquiry sent to ${shop.name}. They will reply shortly.`);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Unable to send enquiry right now. Please try again.";
      setEnquiryError(msg);
    } finally {
      setIsSendingEnquiry(false);
    }
  };

  const uncategorizedCount = useMemo(() => {
    if (!productMeta) return 0;
    return shop.products.filter((p) => !productMeta[p.productId]?.categoryId)
      .length;
  }, [shop.products, productMeta]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    const list = shop.products.filter((item) => {
      const meta = productMeta?.[item.productId];

      if (isLiveShopCatalogue) {
        if (activeCategory === "UNCATEGORIZED" && meta?.categoryId !== null) {
          return false;
        }
        if (
          activeCategory !== "ALL" &&
          activeCategory !== "UNCATEGORIZED" &&
          meta?.categoryId !== activeCategory
        ) {
          return false;
        }
      } else if (
        activeCategory !== "ALL" &&
        item.chipCategory !== activeCategory
      ) {
        return false;
      }

      if (inStockOnly) {
        const hasStock = meta
          ? meta.totalStock > 0
          : item.availability === "in_stock";
        if (!hasStock) return false;
      }

      if (q) {
        const variantMatch = meta?.variants.some((v) =>
          v.label.toLowerCase().includes(q),
        );
        const matches =
          item.name.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.sidebarCategory.toLowerCase().includes(q) ||
          (meta?.categoryName ?? "").toLowerCase().includes(q) ||
          Boolean(variantMatch);
        if (!matches) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") return a.price - b.price;
      if (sortBy === "price_desc") return b.price - a.price;
      return a.name.localeCompare(b.name);
    });
  }, [
    shop.products,
    productMeta,
    isLiveShopCatalogue,
    activeCategory,
    inStockOnly,
    searchTerm,
    sortBy,
  ]);

  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${shop.name}, ${shop.address}, ${shop.area}`,
  )}`;

  const whatsappUrl = `https://wa.me/${shop.whatsappDigits}?text=${encodeURIComponent(
    `Hi ${shop.name}, I found your shop on BazaarRadar and wanted to check product availability.`,
  )}`;

  return (
    <main className="bg-[#f8fbf9] pb-16 text-[#101813]">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0d1410] px-4 py-2.5 text-[13px] font-medium text-white shadow-xl">
          <Check size={15} className="text-[#4ade80]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* SUBTLE MINT BREADCRUMB BAR */}
      <section className="border-b border-[#e4efe7] bg-[#eff8f1]">
        <div className="mx-auto flex max-w-[1140px] flex-wrap items-center justify-between gap-3 px-5 py-3.5 sm:px-8">
          <Link
            href="/search?type=shops"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#0d1410] transition hover:text-[#067134]"
          >
            <ArrowLeft size={15} strokeWidth={2.2} />
            Back to Nearby Shops
          </Link>

          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-[#5c6860]"
          >
            <Link href="/" className="transition hover:text-[#067134]">
              Home
            </Link>
            <span>/</span>
            <Link
              href="/search?type=shops"
              className="transition hover:text-[#067134]"
            >
              Nearby Shops
            </Link>
            <span>/</span>
            <span>{shop.areaShort}</span>
            <span>/</span>
            <span className="font-medium text-[#1c2620]">{shop.name}</span>
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-[1140px] px-5 pt-7 sm:px-8">
        {/* SHOP HERO CARD */}
        <section className="rounded-[22px] border border-[#e3ece6] bg-white p-6 shadow-[0_6px_24px_rgba(12,62,32,0.04)] sm:p-7">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            {/* Left Shop Identity & Info */}
            <div className="max-w-2xl">
              <div className="flex items-start gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[14px] bg-[#e9f6ec] text-[#067134]">
                  <Store size={28} strokeWidth={1.9} />
                </div>

                <div>
                  <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-[#0c130f] sm:text-[30px]">
                    {shop.name}
                  </h1>

                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-[12px] font-semibold ${
                        shop.isOpen
                          ? "bg-[#e1f5e6] text-[#067134]"
                          : "bg-[#f1f3f2] text-[#556259]"
                      }`}
                    >
                      {shop.isOpen ? "Open now" : "Closed"}
                    </span>
                    <span className="rounded-md bg-[#eff2f0] px-2.5 py-0.5 text-[12px] font-medium text-[#39453e]">
                      {shop.category}
                    </span>
                  </div>
                </div>
              </div>

              <p className="mt-4 text-[14.5px] leading-relaxed text-[#425047]">
                {shop.description}
              </p>

              <div className="mt-4 space-y-2 text-[13.5px] text-[#39453e]">
                <p className="flex items-start gap-2">
                  <MapPin
                    size={16}
                    className="mt-0.5 shrink-0 text-[#067134]"
                  />
                  <span>
                    {shop.address} • {shop.distanceKm} km away
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock size={16} className="shrink-0 text-[#067134]" />
                  <span>Open today: {shop.timings}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Package size={16} className="shrink-0 text-[#067134]" />
                  <span>
                    {shop.listedCount} products listed • {shop.updatedLabel}
                  </span>
                </p>
              </div>
            </div>

            {/* Right Action Stack */}
            <div className="flex w-full flex-col gap-2.5 lg:w-[290px] lg:shrink-0">
              <button
                type="button"
                onClick={() => openEnquiry("general")}
                className="inline-flex h-[45px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#067134] px-5 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
              >
                <MessageSquare size={16} strokeWidth={2} />
                Send Enquiry
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={`tel:${shop.phone.replace(/\s+/g, "")}`}
                  className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-[10px] border border-[#067134] bg-white px-3 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#f2faf4]"
                >
                  <Phone size={15} />
                  Call Shop
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-[42px] items-center justify-center gap-1.5 rounded-[10px] border border-[#067134] bg-white px-3 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#f2faf4]"
                >
                  <MessageCircle size={15} />
                  WhatsApp
                </a>
              </div>

              <a
                href={mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center justify-center gap-1 text-[13.5px] font-semibold text-[#067134] transition hover:underline"
              >
                Get Directions
                <ArrowUpRight size={15} />
              </a>
            </div>
          </div>
        </section>

        {/* PRODUCTS HEADER + IN-SHOP SEARCH */}
        <section className="mt-9">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#0c130f] sm:text-[22px]">
              Products at {shop.name} ({shop.listedCount})
            </h2>

            <div className="flex w-full items-center gap-2 rounded-[10px] border border-[#dce4de] bg-white px-3.5 py-2 shadow-[0_2px_8px_rgba(12,62,32,0.03)] focus-within:border-[#067134] sm:w-[310px]">
              <Search size={16} className="shrink-0 text-[#66736b]" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search items, brands, or sizes (S, L, XL)..."
                className="w-full min-w-0 bg-transparent text-[13.5px] text-[#101813] outline-none placeholder:text-[#7a877f]"
              />
            </div>
          </div>

          {/* ZOMATO-STYLE SHOP CATEGORY TABS & SORT BAR */}
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-[16px] border border-[#e3ece6] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-2">
              {isLiveShopCatalogue ? (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveCategory("ALL")}
                    className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                      activeCategory === "ALL"
                        ? "bg-[#067134] text-white"
                        : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                    }`}
                  >
                    All ({shop.listedCount})
                  </button>

                  {(customCategories ?? []).map((cat) => {
                    const active = activeCategory === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setActiveCategory(cat.id)}
                        className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                          active
                            ? "bg-[#067134] text-white"
                            : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                        }`}
                      >
                        {cat.name} ({cat.count})
                      </button>
                    );
                  })}

                  {uncategorizedCount > 0 &&
                    (customCategories ?? []).length > 0 && (
                      <button
                        type="button"
                        onClick={() => setActiveCategory("UNCATEGORIZED")}
                        className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                          activeCategory === "UNCATEGORIZED"
                            ? "bg-[#067134] text-white"
                            : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                        }`}
                      >
                        Other ({uncategorizedCount})
                      </button>
                    )}
                </>
              ) : (
                LEGACY_CATEGORY_TABS.map((cat) => {
                  const key = cat === "All" ? "ALL" : cat;
                  const active = activeCategory === key;
                  const label =
                    cat === "All" ? `All (${shop.listedCount})` : cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(key)}
                      className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                        active
                          ? "bg-[#067134] text-white"
                          : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })
              )}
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
                  onChange={(e) => setSortBy(e.target.value as ShopProductSort)}
                  aria-label="Sort shop products"
                  className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-3.5 pr-8 text-[13px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
                >
                  <option value="price_asc">Sort: Lowest price</option>
                  <option value="price_desc">Sort: Highest price</option>
                  <option value="name_asc">Sort: Name A–Z</option>
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#556259]"
                />
              </div>
            </div>
          </div>

          {/* 3-COLUMN SHOP PRODUCT GRID */}
          {filteredProducts.length === 0 ? (
            <div className="mt-6 rounded-[20px] border border-[#e3ece6] bg-white px-6 py-12 text-center">
              <p className="text-[16px] font-bold text-[#0d1410]">
                No matching items found in {shop.name}
              </p>
              <p className="mt-1 text-[13.5px] text-[#556259]">
                Try clearing your search or ask the shop directly below.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchTerm("");
                  setActiveCategory("ALL");
                  setInStockOnly(false);
                }}
                className="mt-4 rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#055c2a]"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProducts.map((item) => {
                const meta = productMeta?.[item.productId];
                const isOutOfStock = meta ? meta.totalStock <= 0 : false;
                const isInStock = meta
                  ? meta.totalStock > 5
                  : item.availability === "in_stock";
                const hasPriceRange =
                  meta != null && meta.maxPrice > item.price;
                const nonDefaultVariants =
                  meta?.variants.filter(
                    (v) => v.label && v.label !== "Standard",
                  ) ?? [];

                return (
                  <article
                    key={item.productId}
                    className="group flex flex-col overflow-hidden rounded-[18px] border border-[#e3ece6] bg-white shadow-[0_3px_14px_rgba(12,62,32,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[#c8dfd0] hover:shadow-[0_10px_24px_rgba(12,62,32,0.08)]"
                  >
                    {/* Visual Area */}
                    <div className="relative flex h-[210px] items-center justify-center overflow-hidden bg-[#f6f1e6]">
                      <span
                        className={`absolute left-3.5 top-3.5 z-10 rounded-md px-2.5 py-1 text-[11.5px] font-semibold ${
                          isOutOfStock
                            ? "bg-[#fde8e8] text-[#b42318]"
                            : isInStock
                              ? "bg-[#e1f5e6] text-[#067134]"
                              : "bg-[#fef3d6] text-[#9a6310]"
                        }`}
                      >
                        {isOutOfStock
                          ? "Out of stock"
                          : isInStock
                            ? "In stock"
                            : "Low stock"}
                      </span>

                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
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

                    {/* Product Details */}
                    <div className="flex flex-1 flex-col p-4 sm:p-5">
                      <h3 className="line-clamp-2 text-[15.5px] font-bold leading-[1.35] text-[#0d1410]">
                        {item.name}
                      </h3>

                      <p className="mt-1 text-[12.5px] text-[#5c6860]">
                        {item.brand} • {meta?.categoryName ?? item.sidebarCategory}
                      </p>

                      {/* Variant / Size Pills */}
                      {nonDefaultVariants.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {nonDefaultVariants.slice(0, 4).map((v) => (
                            <span
                              key={v.id}
                              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                v.inStock
                                  ? "border-[#dce4de] bg-[#f8fbf9] text-[#1c2620]"
                                  : "border-[#edf1ee] bg-[#f5f6f5] text-[#8d9991] line-through"
                              }`}
                            >
                              {v.label}
                            </span>
                          ))}
                          {nonDefaultVariants.length > 4 && (
                            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
                              +{nonDefaultVariants.length - 4} more
                            </span>
                          )}
                        </div>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <span className="text-[17px] font-extrabold text-[#0c130f]">
                          {hasPriceRange
                            ? `₹${item.price.toLocaleString("en-IN")} – ₹${meta!.maxPrice.toLocaleString("en-IN")}`
                            : `₹${item.price.toLocaleString("en-IN")}`}
                        </span>
                        {!hasPriceRange && item.mrp > item.price && (
                          <span className="text-[12.5px] text-[#6d7a72] line-through">
                            MRP ₹{item.mrp.toLocaleString("en-IN")}
                          </span>
                        )}
                        {!isLiveShopCatalogue && item.isBestLocalPrice && (
                          <span className="rounded-md bg-[#e1f5e6] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
                            Best local price
                          </span>
                        )}
                      </div>

                      <div className="mt-auto pt-4">
                        <Link
                          href={`/products/${item.productId}`}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#067134] bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#067134] hover:text-white"
                        >
                          {nonDefaultVariants.length > 0
                            ? "Select variant & enquire"
                            : isLiveShopCatalogue
                              ? "View details"
                              : "Compare prices"}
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

        {/* CUSTOM ENQUIRY BANNER */}
        <section className="mt-10 flex flex-col justify-between gap-4 rounded-[18px] border border-[#d6ecd9] bg-[#e9f6ec] p-6 sm:flex-row sm:items-center sm:px-7">
          <div>
            <h3 className="text-[16.5px] font-bold text-[#0c130f]">
              Looking for something not listed? Ask {shop.name} directly.
            </h3>
            <p className="mt-0.5 text-[13.5px] text-[#425047]">
              Request custom items or check availability.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openEnquiry("custom")}
            className="inline-flex h-[44px] shrink-0 items-center justify-center rounded-[10px] bg-[#067134] px-6 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a]"
          >
            Send Custom Enquiry
          </button>
        </section>
      </div>

      {/* ENQUIRY MODAL */}
      {enquiryOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[460px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-bold text-[#0d1410]">
                  {enquiryMode === "custom"
                    ? `Ask ${shop.name} for an Item`
                    : `Send Enquiry to ${shop.name}`}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
                  {shop.address} • {shop.timings}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnquiryOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            {enquiryError && (
              <p className="mt-3 rounded-lg border border-[#f3c6c6] bg-[#fef2f2] px-3 py-2 text-[12.5px] font-medium text-[#a62626]">
                {enquiryError}
              </p>
            )}

            <form onSubmit={handleEnquirySubmit} className="mt-4 space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="shop-enquiry-name"
                    className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Your Name
                  </label>
                  <input
                    id="shop-enquiry-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your name"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="shop-enquiry-phone"
                    className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Phone
                  </label>
                  <input
                    id="shop-enquiry-phone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="shop-enquiry-message"
                  className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                >
                  Message
                </label>
                <textarea
                  id="shop-enquiry-message"
                  rows={3}
                  value={enquiryMessage}
                  onChange={(e) => setEnquiryMessage(e.target.value)}
                  className="w-full rounded-[10px] border border-[#dce4de] p-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                />
              </div>

              <div className="flex items-center justify-between rounded-[10px] bg-[#f4f8f5] px-3.5 py-2.5 text-[12px] text-[#4b574f]">
                <span>Direct shop phone:</span>
                <a
                  href={`tel:${shop.phone.replace(/\s+/g, "")}`}
                  className="font-semibold text-[#067134] hover:underline"
                >
                  {shop.phone}
                </a>
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setEnquiryOpen(false)}
                  className="rounded-[10px] border border-[#dce4de] px-4 py-2 text-[13.5px] font-semibold text-[#2c3830] hover:bg-[#f6faf7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingEnquiry}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#055c2a] disabled:opacity-60"
                >
                  <Send size={14} />
                  {isSendingEnquiry ? "Sending..." : "Send Enquiry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}