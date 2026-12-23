"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  Check,
  Clock,
  MessageSquare,
  Phone,
  Send,
  Store,
  X,
  ZoomIn,
} from "lucide-react";

import { getAuthSession } from "@/lib/auth/session";
import type {
  OfferSortMode,
  ProductDetailView,
  ShopProductOffer,
} from "./productDetailTypes";

import { ApiError } from "@/lib/api/client";
import { createEnquiry } from "@/lib/api/enquiries";
import { isUuid } from "@/lib/api/location";

function toCategorySlug(label: string): string {
  return label
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function ProductPackArt({
  brand,
  packLabel,
  packSize,
  packAccent,
  imageUrl,
  name,
  compact = false,
}: {
  brand: string;
  packLabel: string;
  packSize: string;
  packAccent: string;
  imageUrl?: string;
  name: string;
  compact?: boolean;
}) {
  if (imageUrl) {
    return (
      <img
        src={imageUrl}
        alt={name}
        className={
          compact
            ? "h-14 w-14 object-contain"
            : "h-56 w-56 object-contain sm:h-64 sm:w-64"
        }
      />
    );
  }

  if (compact) {
    return (
      <div className="flex h-[54px] w-[44px] flex-col items-center justify-between rounded-md border border-black/10 bg-white p-1.5 shadow-xs">
        <span
          className="h-1 w-5 rounded-full opacity-80"
          style={{ backgroundColor: packAccent }}
        />
        <span
          className="line-clamp-2 text-center text-[7px] font-extrabold leading-tight"
          style={{ color: packAccent }}
        >
          {packLabel}
        </span>
        <span className="text-[6.5px] font-semibold text-[#5c6860]">
          {packSize}
        </span>
      </div>
    );
  }

  return (
    <div className="flex h-[220px] w-[172px] flex-col items-center justify-between rounded-2xl border border-black/10 bg-white p-4 shadow-[0_14px_30px_rgba(0,0,0,0.09)] sm:h-[246px] sm:w-[192px]">
      <div className="flex w-full items-center justify-between">
        <span
          className="h-2 w-12 rounded-full opacity-85"
          style={{ backgroundColor: packAccent }}
        />
        <span className="flex h-4 w-4 items-center justify-center rounded-[2px] border border-[#067134]">
          <span className="h-2 w-2 rounded-full bg-[#067134]" />
        </span>
      </div>

      <div
        className="my-3 flex w-full flex-1 flex-col items-center justify-center rounded-xl px-3 py-4 text-center"
        style={{ backgroundColor: `${packAccent}16` }}
      >
        <span
          className="text-[11px] font-bold uppercase tracking-wider"
          style={{ color: packAccent }}
        >
          {brand}
        </span>
        <span className="mt-1.5 text-[15px] font-extrabold leading-snug text-[#141d17]">
          {packLabel}
        </span>
      </div>

      <span className="text-[12px] font-semibold text-[#5c6860]">
        {packSize}
      </span>
    </div>
  );
}

export default function ProductDetailClient({
  product,
}: {
  product: ProductDetailView;
}) {
  const [sortMode, setSortMode] = useState<OfferSortMode>("lowest_price");
  const [inStockOnly, setInStockOnly] = useState(false);

  // Modals & Enquiry state
  const [zoomOpen, setZoomOpen] = useState(false);
  const [enquiryOffer, setEnquiryOffer] = useState<ShopProductOffer | null>(
    null,
  );
  const [sentShopIds, setSentShopIds] = useState<string[]>([]);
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

  const lowestOffer = useMemo(() => {
    return [...product.offers].sort((a, b) => a.price - b.price)[0];
  }, [product.offers]);

  const inStockShopCount = useMemo(
    () => product.offers.filter((o) => o.availability === "in_stock").length,
    [product.offers],
  );

  const maxSavings = Math.max(0, product.mrp - product.minPrice);

  const visibleOffers = useMemo(() => {
    const list = inStockOnly
      ? product.offers.filter((o) => o.availability === "in_stock")
      : product.offers;

    return [...list].sort((a, b) => {
      if (sortMode === "nearest") return a.distanceKm - b.distanceKm;
      return a.price - b.price;
    });
  }, [product.offers, sortMode, inStockOnly]);

  const openEnquiryModal = (offer: ShopProductOffer) => {
    setEnquiryOffer(offer);
    setEnquiryError(null);
    setEnquiryMessage(
      `Hi ${offer.shopName}, is ${product.name} available today at ₹${offer.price}?`,
    );
  };

  const handleEnquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryOffer) return;

    if (!customerName.trim() || !customerPhone.trim() || !enquiryMessage.trim()) {
      setEnquiryError("Please enter your name, phone number, and message.");
      return;
    }

    setEnquiryError(null);
    setIsSendingEnquiry(true);

    try {
      if (isUuid(enquiryOffer.shopId)) {
        await createEnquiry({
          shop_id: enquiryOffer.shopId,
          variant_id: enquiryOffer.variantId ?? null,
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          message: enquiryMessage.trim(),
        });
      }

      setSentShopIds((prev) =>
        prev.includes(enquiryOffer.shopId)
          ? prev
          : [...prev, enquiryOffer.shopId],
      );
      const sentToName = enquiryOffer.shopName;
      setEnquiryOffer(null);
      showToast(`Enquiry sent to ${sentToName}. They will respond shortly.`);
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

  const scrollToCompare = () => {
    const el = document.getElementById("compare-shops");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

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
            <Link
              href={`/categories/${toCategorySlug(product.chipCategory)}`}
              className="transition hover:text-[#067134]"
            >
              {product.chipCategory}
            </Link>
            <span>/</span>
            <span>{product.sidebarCategory}</span>
            <span>/</span>
            <span className="font-medium text-[#1c2620]">{product.name}</span>
          </nav>
        </div>
      </section>

      <div className="mx-auto max-w-[1140px] px-5 pt-7 sm:px-8">
        {/* MAIN PRODUCT HERO CARD */}
        <section className="rounded-[22px] border border-[#e3ece6] bg-white p-5 shadow-[0_6px_24px_rgba(12,62,32,0.04)] sm:p-7">
          <div className="grid gap-7 md:grid-cols-12 md:items-center">
            {/* Left Visual Showcase */}
            <div className="md:col-span-5">
              <div className="relative flex aspect-square max-h-[360px] w-full items-center justify-center rounded-[18px] bg-[#f6f1e6] p-6">
                <span className="absolute left-4 top-4 rounded-md bg-[#dff4e5] px-3 py-1 text-[12px] font-semibold text-[#067134]">
                  In stock at {inStockShopCount} shops
                </span>

                <ProductPackArt
                  brand={product.brand}
                  packLabel={product.packLabel}
                  packSize={product.packSize}
                  packAccent={product.packAccent}
                  imageUrl={product.imageUrl}
                  name={product.name}
                />

                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Preview product image"
                  className="absolute bottom-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-full border border-[#e2e7e4] bg-white/95 text-[#334038] shadow-xs transition hover:border-[#067134] hover:text-[#067134]"
                >
                  <ZoomIn size={16} />
                </button>
              </div>
            </div>

            {/* Right Product Details */}
            <div className="md:col-span-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#e6f5ea] px-3 py-1 text-[12px] font-semibold text-[#067134]">
                  {product.sidebarCategory}
                </span>
                <span className="text-[13.5px] font-semibold text-[#1c2620]">
                  {product.brand}
                </span>
              </div>

              <h1 className="mt-3 text-[28px] font-extrabold leading-[1.16] tracking-[-0.03em] text-[#0c130f] sm:text-[34px]">
                {product.name}
              </h1>

              <p className="mt-2 text-[14.5px] text-[#556259]">
                {product.description} • {product.packSize} pack
              </p>

              {/* Soft Pale Mint Price Summary Box */}
              <div className="mt-5 rounded-[14px] border border-[#d6ecd9] bg-[#ebf7ee] p-4 sm:p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="text-[24px] font-extrabold tracking-[-0.02em] text-[#0c130f] sm:text-[26px]">
                    {product.minPrice === product.maxPrice
                      ? `₹${product.minPrice}`
                      : `₹${product.minPrice} – ₹${product.maxPrice}`}
                  </span>

                  {product.mrp > product.minPrice && (
                    <span className="text-[14px] font-medium text-[#5c6860] line-through">
                      MRP ₹{product.mrp}
                    </span>
                  )}

                  {maxSavings > 0 && (
                    <span className="rounded-full bg-[#cfeeda] px-2.5 py-0.5 text-[12px] font-bold text-[#067134]">
                      Save up to ₹{maxSavings}
                    </span>
                  )}
                </div>

                {lowestOffer && (
                  <p className="mt-1.5 text-[13px] font-medium text-[#2c3c32]">
                    Lowest price at{" "}
                    <strong className="font-semibold text-[#0d1410]">
                      {lowestOffer.shopName}
                    </strong>{" "}
                    ({lowestOffer.distanceKm} km) • {product.area}
                  </p>
                )}
              </div>

              {/* 3 Metadata Chips */}
              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3eae5] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#334038]">
                  <Store size={14} className="text-[#4b574f]" />
                  {product.offers.length} nearby shops
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3eae5] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#334038]">
                  <Clock size={14} className="text-[#4b574f]" />
                  {product.updatedLabel}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#e3eae5] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#334038]">
                  <Phone size={14} className="text-[#4b574f]" />
                  Direct shop contact
                </span>
              </div>

              {/* 2 Action Buttons */}
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={scrollToCompare}
                  className="inline-flex h-[46px] flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#067134] px-5 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
                >
                  <ArrowDown size={16} strokeWidth={2.2} />
                  Compare {product.offers.length} Nearby Shops
                </button>

                {lowestOffer && (
                  <button
                    type="button"
                    onClick={() => openEnquiryModal(lowestOffer)}
                    className="inline-flex h-[46px] flex-1 items-center justify-center gap-2 rounded-[10px] border border-[#067134] bg-white px-5 text-[14px] font-semibold text-[#067134] transition hover:bg-[#f2faf4]"
                  >
                    <MessageSquare size={16} strokeWidth={2} />
                    Ask Lowest-Price Shop
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* COMPARE PRICES AT NEARBY SHOPS */}
        <section id="compare-shops" className="mt-10 scroll-mt-24">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#0c130f] sm:text-[22px]">
              Compare prices at nearby shops ({visibleOffers.length})
            </h2>

            {/* Sort & Stock Filter Pills */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSortMode("lowest_price")}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  sortMode === "lowest_price"
                    ? "bg-[#067134] text-white"
                    : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                }`}
              >
                Lowest price
              </button>

              <button
                type="button"
                onClick={() => setSortMode("nearest")}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  sortMode === "nearest"
                    ? "bg-[#067134] text-white"
                    : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                }`}
              >
                Nearest first
              </button>

              <button
                type="button"
                onClick={() => setInStockOnly((prev) => !prev)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition ${
                  inStockOnly
                    ? "border border-[#067134] bg-[#e6f5ea] text-[#067134]"
                    : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                }`}
              >
                In stock only
              </button>
            </div>
          </div>

          {/* Stacked Shop Comparison Cards */}
          <div className="mt-5 space-y-3.5">
            {visibleOffers.length === 0 ? (
              <div className="rounded-[18px] border border-[#e3ece6] bg-white px-6 py-10 text-center">
                <p className="text-[15px] font-bold text-[#0d1410]">
                  No shops match this filter right now.
                </p>
                <button
                  type="button"
                  onClick={() => setInStockOnly(false)}
                  className="mt-3 text-[13.5px] font-semibold text-[#067134] hover:underline"
                >
                  Show all {product.offers.length} nearby shops
                </button>
              </div>
            ) : (
              visibleOffers.map((offer) => {
                const isBestPrice = offer.price === product.minPrice;
                const isInStock = offer.availability === "in_stock";
                const enquirySent = sentShopIds.includes(offer.shopId);

                return (
                  <article
                    key={offer.shopId}
                    className={`flex flex-col justify-between gap-4 rounded-[18px] border bg-white p-5 shadow-[0_3px_14px_rgba(12,62,32,0.04)] transition sm:flex-row sm:items-center sm:px-6 ${
                      isBestPrice
                        ? "border-[#067134] ring-1 ring-[#067134]/15"
                        : "border-[#e3ece6] hover:border-[#c8dfd0]"
                    }`}
                  >
                    {/* Left Shop Info */}
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="text-[17px] font-bold text-[#0d1410]">
                          {offer.shopName}
                        </h3>
                        {isBestPrice && (
                          <span className="rounded-md bg-[#e1f5e6] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
                            Best price
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-[13.5px] text-[#556259]">
                        {offer.addressShort} • {offer.distanceKm} km •{" "}
                        {offer.closingTimeLabel}
                      </p>

                      <div className="mt-2.5">
                        <span
                          className={`inline-flex rounded-md px-2.5 py-0.5 text-[11.5px] font-semibold ${
                            isInStock
                              ? "bg-[#e3f5e8] text-[#067134]"
                              : "bg-[#fef3d6] text-[#9a6310]"
                          }`}
                        >
                          {isInStock ? "In stock" : "Low stock"}
                        </span>
                      </div>
                    </div>

                    {/* Right Price & Actions */}
                    <div className="flex flex-col gap-3 sm:items-end">
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-[22px] font-extrabold tracking-[-0.02em] text-[#0c130f]">
                          ₹{offer.price}
                        </span>
                        {isBestPrice && offer.mrp > offer.price && (
                          <span className="text-[13.5px] text-[#6d7a72] line-through">
                            MRP ₹{offer.mrp}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => openEnquiryModal(offer)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-[10px] px-4 py-2 text-[13.5px] font-semibold transition ${
                            enquirySent
                              ? "border border-[#cce7d4] bg-[#e9f6ec] text-[#067134]"
                              : isBestPrice
                                ? "bg-[#067134] text-white hover:bg-[#055c2a]"
                                : "border border-[#067134] bg-white text-[#067134] hover:bg-[#f2faf4]"
                          }`}
                        >
                          {enquirySent ? (
                            <>
                              <Check size={14} strokeWidth={2.5} />
                              Enquiry Sent
                            </>
                          ) : (
                            "Send Enquiry"
                          )}
                        </button>

                        <Link
                          href={`/shops/${offer.shopId}`}
                          className="inline-flex items-center justify-center rounded-[10px] border border-[#067134] bg-white px-4 py-2 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#f2faf4]"
                        >
                          View Shop
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </section>

        {/* SIMILAR PRODUCTS NEARBY */}
        {product.similarProducts.length > 0 && (
          <section className="mt-12">
            <h2 className="text-[20px] font-extrabold tracking-[-0.02em] text-[#0c130f]">
              Similar products nearby
            </h2>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {product.similarProducts.map((sim) => (
                <Link
                  key={sim.id}
                  href={`/products/${sim.id}`}
                  className="group flex items-center gap-4 rounded-[18px] border border-[#e3ece6] bg-white p-4 shadow-[0_3px_12px_rgba(12,62,32,0.03)] transition hover:-translate-y-0.5 hover:border-[#b7d6c2] hover:shadow-[0_10px_22px_rgba(12,62,32,0.07)]"
                >
                  <div className="flex h-[84px] w-[84px] shrink-0 items-center justify-center rounded-[12px] bg-[#f6f1e6] p-2">
                    <ProductPackArt
                      brand={sim.brand}
                      packLabel={sim.packLabel}
                      packSize={sim.packSize}
                      packAccent={sim.packAccent}
                      imageUrl={sim.imageUrl}
                      name={sim.name}
                      compact
                    />
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-[15px] font-bold text-[#0d1410] group-hover:text-[#067134]">
                      {sim.name}
                    </h3>
                    <p className="mt-0.5 truncate text-[12px] text-[#5c6860]">
                      {sim.brand} • {sim.sidebarCategory}
                    </p>
                    <p className="mt-1.5 text-[15px] font-extrabold text-[#0c130f]">
                      ₹{sim.minPrice} – ₹{sim.maxPrice}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-[#66736b]">
                      MRP ₹{sim.mrp} • In stock at {sim.shopCount} shops
                    </p>
                    <p className="text-[11.5px] text-[#66736b]">
                      {sim.areaShort}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* SEND ENQUIRY MODAL */}
      {enquiryOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[460px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-bold text-[#0d1410]">
                  Send Enquiry to {enquiryOffer.shopName}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
                  {product.name} • Listed at ₹{enquiryOffer.price} (
                  {enquiryOffer.distanceKm} km away)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEnquiryOffer(null)}
                aria-label="Close enquiry modal"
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
                    htmlFor="enquiry-name"
                    className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Your Name
                  </label>
                  <input
                    id="enquiry-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Enter your name"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="enquiry-phone"
                    className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Phone{" "}
                    <span className="font-normal text-[#6d7a72]">
                      (optional)
                    </span>
                  </label>
                  <input
                    id="enquiry-phone"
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
                  htmlFor="enquiry-message"
                  className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                >
                  Your Message
                </label>
                <textarea
                  id="enquiry-message"
                  rows={3}
                  value={enquiryMessage}
                  onChange={(e) => setEnquiryMessage(e.target.value)}
                  className="w-full rounded-[10px] border border-[#dce4de] p-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                />
              </div>

              <div className="flex items-center justify-between rounded-[10px] bg-[#f4f8f5] px-3.5 py-2.5 text-[12px] text-[#4b574f]">
                <span>Direct shop phone:</span>
                <a
                  href={`tel:${enquiryOffer.phone.replace(/\s+/g, "")}`}
                  className="font-semibold text-[#067134] hover:underline"
                >
                  {enquiryOffer.phone}
                </a>
              </div>

              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setEnquiryOffer(null)}
                  className="rounded-[10px] border border-[#dce4de] px-4 py-2 text-[13.5px] font-semibold text-[#2c3830] hover:bg-[#f6faf7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingEnquiry}
                  className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Send size={14} />
                  {isSendingEnquiry ? "Sending..." : "Send Enquiry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRODUCT PREVIEW LIGHTBOX */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[1px]"
          onClick={() => setZoomOpen(false)}
        >
          <div
            className="relative flex w-full max-w-[440px] flex-col items-center rounded-[22px] bg-[#f6f1e6] p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close preview"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#28342d] shadow-xs hover:text-[#067134]"
            >
              <X size={18} />
            </button>

            <ProductPackArt
              brand={product.brand}
              packLabel={product.packLabel}
              packSize={product.packSize}
              packAccent={product.packAccent}
              imageUrl={product.imageUrl}
              name={product.name}
            />

            <p className="mt-5 text-center text-[16px] font-bold text-[#0d1410]">
              {product.name}
            </p>
            <p className="mt-1 text-center text-[13px] text-[#556259]">
              {product.brand} • {product.packSize} pack • MRP ₹{product.mrp}
            </p>
          </div>
        </div>
      )}
    </main>
  );
}