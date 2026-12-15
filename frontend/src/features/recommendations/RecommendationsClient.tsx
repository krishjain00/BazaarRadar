"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BarChart2,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  TrendingUp,
} from "lucide-react";

import { useShopkeeperWorkspace } from "@/components/shopkeeper/ShopkeeperShell";
import {
  CATEGORY_DEMAND_TRENDS,
  INITIAL_RECOMMENDATIONS,
} from "./mockData";
import type {
  RadiusOption,
  RecommendationFilterTab,
  StockRecommendation,
} from "./types";

const ITEMS_PER_PAGE = 5;

function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

function StatusBadge({ item }: { item: StockRecommendation }) {
  if (item.actioned) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-[#e3f5e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
        <Check size={11} strokeWidth={2.6} />
        Stocked ({item.currentStock ?? item.suggestedUnits})
      </span>
    );
  }

  if (item.status === "not_listed") {
    return (
      <span className="inline-flex rounded-full bg-[#eff2f0] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#4f5c54]">
        Not Listed
      </span>
    );
  }

  return (
    <span className="inline-flex rounded-full bg-[#fef3d6] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#9a6310]">
      Low ({item.currentStock ?? 0} units)
    </span>
  );
}

export default function RecommendationsClient() {
  const { searchQuery, setListedProductsCount } = useShopkeeperWorkspace();

  const [recommendations, setRecommendations] = useState<StockRecommendation[]>(
    INITIAL_RECOMMENDATIONS,
  );
  const [activeTab, setActiveTab] = useState<RecommendationFilterTab>("all");
  const [radiusKm, setRadiusKm] = useState<RadiusOption>("3");
  const [selectedId, setSelectedId] = useState<string>(
    INITIAL_RECOMMENDATIONS[1].id,
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const activeRecommendations = useMemo(
    () => recommendations.filter((item) => !item.dismissed),
    [recommendations],
  );

  const dismissedCount = useMemo(
    () => recommendations.filter((item) => item.dismissed).length,
    [recommendations],
  );

  // Summary KPIs
  const counts = useMemo(() => {
    const all = activeRecommendations.length;
    const notListed = activeRecommendations.filter(
      (i) => i.status === "not_listed" && !i.actioned,
    ).length;
    const restockSoon = activeRecommendations.filter(
      (i) => i.status === "low_stock" && !i.actioned,
    ).length;
    const risingFast = activeRecommendations.filter(
      (i) => i.growthPct >= 18,
    ).length;
    const totalUpside = activeRecommendations.reduce(
      (sum, item) => sum + item.estMonthlyUpside,
      0,
    );

    return {
      all,
      notListed,
      restockSoon,
      risingFast,
      totalUpside,
    };
  }, [activeRecommendations]);

  // Filtered Table Items
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const maxRadius = Number(radiusKm);

    return activeRecommendations.filter((item) => {
      if (maxRadius < 3 && item.searchRadiusKm > maxRadius) {
        return false;
      }

      if (activeTab === "not_listed" && item.status !== "not_listed") {
        return false;
      }
      if (activeTab === "restock_soon" && item.status !== "low_stock") {
        return false;
      }
      if (activeTab === "rising_fast" && item.growthPct < 18) {
        return false;
      }

      if (q) {
        const matches =
          item.productName.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [activeRecommendations, activeTab, radiusKm, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredItems.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedItems = filteredItems.slice(
    startIdx,
    startIdx + ITEMS_PER_PAGE,
  );

  const selectedItem =
    activeRecommendations.find((item) => item.id === selectedId) ??
    filteredItems[0] ??
    activeRecommendations[0] ??
    null;

  const handleApplyRecommendation = (item: StockRecommendation) => {
    if (item.actioned) return;

    const wasNotListed = item.status === "not_listed";
    const nextUnits = (item.currentStock ?? 0) + item.suggestedUnits;

    setRecommendations((prev) =>
      prev.map((rec) =>
        rec.id === item.id
          ? {
              ...rec,
              actioned: true,
              currentStock: nextUnits,
            }
          : rec,
      ),
    );

    if (wasNotListed) {
      setListedProductsCount((c) => c + 1);
      showToast(
        `${item.productName} added to your shop (+${item.suggestedUnits} units at ₹${item.targetPrice}).`,
      );
    } else {
      showToast(
        `${item.productName} restocked (+${item.suggestedUnits} units → ${nextUnits} total).`,
      );
    }
  };

  const handleDismiss = (item: StockRecommendation) => {
    setRecommendations((prev) =>
      prev.map((rec) =>
        rec.id === item.id ? { ...rec, dismissed: true } : rec,
      ),
    );

    const remaining = activeRecommendations.filter((r) => r.id !== item.id);
    if (remaining.length > 0) {
      setSelectedId(remaining[0].id);
    }
    showToast(`Dismissed "${item.productName}" from suggestions.`);
  };

  const handleRestoreDismissed = () => {
    setRecommendations((prev) =>
      prev.map((rec) => ({ ...rec, dismissed: false })),
    );
    showToast("Restored dismissed suggestions.");
  };

  const handleRefreshInsights = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      setIsRefreshing(false);
      showToast(`Demand insights refreshed for Malviya Nagar (${radiusKm} km).`);
    }, 450);
  };

  const demandIndexLabel =
    radiusKm === "2" ? "High (+21%)" : radiusKm === "5" ? "High (+15%)" : "High (+18%)";

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      {/* Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0d1410] px-4 py-2.5 text-[13px] font-medium text-white shadow-xl">
          <Check size={15} className="text-[#4ade80]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 4 KPI STAT CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Area Demand Index */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <BarChart2 size={16} className="text-[#067134]" />
              <span>Area Demand Index</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              +4.2% vs last mo
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {demandIndexLabel}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Malviya Nagar • {radiusKm} km radius
          </p>
        </div>

        {/* Card 2: Actionable Suggestions */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <Lightbulb size={16} className="text-[#067134]" />
            <span>Actionable Suggestions</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {counts.all} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            High-confidence stock picks
          </p>
        </div>

        {/* Card 3: Unstocked Demand */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <Box size={16} className="text-[#c88a12]" />
              <span>Unstocked Demand</span>
            </div>
            <span className="rounded-md bg-[#fef3d6] px-2 py-0.5 text-[11px] font-semibold text-[#9a6310]">
              Opportunity
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {counts.notListed} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Searched nearby, not in shop
          </p>
        </div>

        {/* Card 4: Est. Monthly Upside */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <TrendingUp size={16} className="text-[#067134]" />
              <span>Est. Monthly Upside</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              +11% potential
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {formatInr(counts.totalUpside)}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            By stocking top picks
          </p>
        </div>
      </section>

      {/* FILTER & MODE TOOLBAR */}
      <section className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e6ede8] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "all" as const, label: `All Suggestions (${counts.all})` },
            {
              key: "not_listed" as const,
              label: `Not in Shop (${counts.notListed})`,
            },
            {
              key: "restock_soon" as const,
              label: `Restock Soon (${counts.restockSoon})`,
            },
            {
              key: "rising_fast" as const,
              label: `Rising Fast (${counts.risingFast})`,
            },
          ].map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setCurrentPage(1);
                }}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                  active
                    ? "bg-[#067134] text-white"
                    : "border border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134] hover:text-[#067134]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}

          <span className="mx-1 hidden h-6 w-px bg-[#e6ece8] sm:inline-block" />

          <div className="relative">
            <select
              value={radiusKm}
              onChange={(e) => {
                setRadiusKm(e.target.value as RadiusOption);
                setCurrentPage(1);
              }}
              aria-label="Filter by radius"
              className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-3.5 pr-8 text-[13px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
            >
              <option value="2">Radius: Within 2 km</option>
              <option value="3">Radius: Within 3 km</option>
              <option value="5">Radius: Within 5 km</option>
            </select>
            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#556259]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center rounded-full bg-[#e3f5e8] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#067134]">
            Intelligence Mode: Active
          </span>

          <button
            type="button"
            onClick={handleRefreshInsights}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#dce4de] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
          >
            <RefreshCw
              size={14}
              className={isRefreshing ? "animate-spin text-[#067134]" : ""}
            />
            Refresh Insights
          </button>
        </div>
      </section>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* LEFT RECOMMENDATIONS TABLE (8 cols) */}
        <div className="flex flex-col overflow-hidden rounded-[18px] border border-[#e6ede8] bg-white shadow-[0_2px_12px_rgba(12,62,32,0.03)] lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6">
            <div>
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Explainable Stock Recommendations
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5c6860]">
                Prioritized by neighborhood searches, customer inquiries, and
                your current inventory
              </p>
            </div>

            {dismissedCount > 0 && (
              <button
                type="button"
                onClick={handleRestoreDismissed}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4de] px-3 py-1.5 text-[12px] font-semibold text-[#334038] transition hover:border-[#067134] hover:text-[#067134]"
              >
                <RotateCcw size={12} />
                Restore {dismissedCount} dismissed
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-[13.5px]">
              <thead>
                <tr className="border-y border-[#edf1ee] bg-[#f8fbf9] text-[12px] font-semibold text-[#556259]">
                  <th className="px-5 py-3 sm:px-6">Product</th>
                  <th className="px-4 py-3">Local Demand</th>
                  <th className="px-4 py-3">Your Status</th>
                  <th className="px-4 py-3">Est. Upside</th>
                  <th className="px-5 py-3 text-right sm:px-6">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#edf1ee]">
                {paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center text-[13.5px] text-[#5c6860]"
                    >
                      No recommendations match the current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => {
                    const isSelected = selectedItem?.id === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedId(item.id)}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? "bg-[#eef8f1] shadow-[inset_3px_0_0_0_#067134]"
                            : "hover:bg-[#fafcfa]"
                        }`}
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="font-semibold text-[#0d1410]">
                            {item.productName}
                          </p>
                          <p className="text-[12px] text-[#66736b]">
                            {item.brand}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-[13px] font-medium text-[#1c2620]">
                            {item.localSearches} searches
                          </p>
                          <span className="mt-1 inline-flex rounded-full bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
                            +{item.growthPct}%
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusBadge item={item} />
                        </td>

                        <td className="px-4 py-3.5 font-semibold text-[#1c2620]">
                          +{formatInr(item.estMonthlyUpside)}/mo
                        </td>

                        <td
                          className="px-5 py-3.5 text-right sm:px-6"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {item.actioned ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-[#cce7d4] bg-[#e9f6ec] px-3 py-1.5 text-[12.5px] font-semibold text-[#067134]">
                              <Check size={13} />
                              Done
                            </span>
                          ) : item.status === "not_listed" ? (
                            <button
                              type="button"
                              onClick={() => handleApplyRecommendation(item)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition ${
                                isSelected
                                  ? "border-[#067134] bg-[#067134] text-white hover:bg-[#055c2a]"
                                  : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                              }`}
                            >
                              <Plus size={13} />
                              Add to Shop
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleApplyRecommendation(item)}
                              className={`inline-flex items-center rounded-lg border px-3.5 py-1.5 text-[12.5px] font-semibold transition ${
                                isSelected
                                  ? "border-[#067134] bg-[#067134] text-white hover:bg-[#055c2a]"
                                  : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                              }`}
                            >
                              Restock
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="mt-auto flex items-center justify-between border-t border-[#edf1ee] px-5 py-3.5 text-[12.5px] text-[#556259] sm:px-6">
            <span>
              {filteredItems.length === 0
                ? "Showing 0 suggestions"
                : `Showing ${startIdx + 1}–${Math.min(
                    startIdx + ITEMS_PER_PAGE,
                    filteredItems.length,
                  )} of ${filteredItems.length} suggestions`}
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dce4de] bg-white text-[#28342d] transition hover:border-[#067134] hover:text-[#067134] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={15} />
              </button>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                aria-label="Next page"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dce4de] bg-white text-[#28342d] transition hover:border-[#067134] hover:text-[#067134] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT EXPLAINABILITY & TRENDS COLUMN (4 cols) */}
        <div className="space-y-5 lg:col-span-4">
          {/* WHY WE RECOMMEND THIS */}
          {selectedItem ? (
            <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
                  Why We Recommend This
                </h2>
                <span className="rounded-md bg-[#e3f5e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
                  {selectedItem.matchScore}% match
                </span>
              </div>

              <div className="mt-3.5">
                <p className="text-[14.5px] font-bold text-[#0d1410]">
                  {selectedItem.productName}
                </p>
                <p className="text-[12.5px] text-[#5c6860]">
                  {selectedItem.brand} • {selectedItem.category}
                </p>
              </div>

              {/* 3 Explainable Reasons */}
              <div className="mt-4 space-y-3 text-[13px] text-[#28342d]">
                <div className="flex items-start gap-2.5">
                  <Search
                    size={15}
                    className="mt-0.5 shrink-0 text-[#067134]"
                  />
                  <p>
                    <strong className="font-semibold text-[#0d1410]">
                      Local Searches:
                    </strong>{" "}
                    {selectedItem.localSearches} shoppers searched within{" "}
                    {selectedItem.searchRadiusKm} km
                  </p>
                </div>

                <div className="flex items-start gap-2.5">
                  <Box size={15} className="mt-0.5 shrink-0 text-[#067134]" />
                  <p>
                    <strong className="font-semibold text-[#0d1410]">
                      Supply Gap:
                    </strong>{" "}
                    Only {selectedItem.nearbyShopsWithStock} nearby{" "}
                    {selectedItem.nearbyShopsWithStock === 1 ? "shop" : "shops"}{" "}
                    have stock
                  </p>
                </div>

                <div className="flex items-start gap-2.5">
                  <BarChart2
                    size={15}
                    className="mt-0.5 shrink-0 text-[#067134]"
                  />
                  <p>
                    <strong className="font-semibold text-[#0d1410]">
                      Your Stock:
                    </strong>{" "}
                    {selectedItem.actioned
                      ? `${selectedItem.currentStock ?? selectedItem.suggestedUnits} units now available in your store`
                      : selectedItem.status === "not_listed"
                        ? "Not yet listed in your store"
                        : `${selectedItem.currentStock ?? 0} units left (below min level ${selectedItem.minLevel})`}
                  </p>
                </div>
              </div>

              {/* Suggested Action Box */}
              <div className="mt-4 rounded-[10px] bg-[#e9f6ec] px-3.5 py-2.5 text-[12.5px] font-semibold text-[#067134]">
                {selectedItem.status === "not_listed"
                  ? "Suggested Opening Stock"
                  : "Suggested Restock"}
                : +{selectedItem.suggestedUnits} units • Target Price: ₹
                {selectedItem.targetPrice}
              </div>

              {/* Primary CTA */}
              <button
                type="button"
                disabled={selectedItem.actioned}
                onClick={() => handleApplyRecommendation(selectedItem)}
                className="mt-4 flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#067134] text-[14px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-default disabled:bg-[#cce7d4] disabled:text-[#067134]"
              >
                {selectedItem.actioned ? (
                  <>
                    <Check size={16} strokeWidth={2.4} />
                    Applied to Store Inventory
                  </>
                ) : selectedItem.status === "not_listed" ? (
                  <>
                    Add to Shop (+{selectedItem.suggestedUnits} Units)
                    <ArrowRight size={15} strokeWidth={2.3} />
                  </>
                ) : (
                  <>
                    Restock +{selectedItem.suggestedUnits} Units
                    <ArrowRight size={15} strokeWidth={2.3} />
                  </>
                )}
              </button>

              {!selectedItem.actioned && (
                <button
                  type="button"
                  onClick={() => handleDismiss(selectedItem)}
                  className="mt-3 block w-full text-center text-[12.5px] font-medium text-[#5c6860] transition hover:text-[#1c2620] hover:underline"
                >
                  Dismiss suggestion
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-[18px] border border-[#e6ede8] bg-white p-6 text-center shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
              <p className="text-[15px] font-bold text-[#0d1410]">
                All caught up!
              </p>
              <p className="mt-1 text-[13px] text-[#5c6860]">
                No pending recommendations right now.
              </p>
              {dismissedCount > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreDismissed}
                  className="mt-4 rounded-lg bg-[#067134] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#055c2a]"
                >
                  Restore dismissed suggestions
                </button>
              )}
            </div>
          )}

          {/* CATEGORY DEMAND TRENDS */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Category Demand Trends
            </h2>

            <div className="mt-4 space-y-4">
              {CATEGORY_DEMAND_TRENDS.map((trend) => (
                <div key={trend.category}>
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-[#1c2620]">
                      {trend.category}
                    </span>
                    <span className="font-bold text-[#0d1410]">
                      {trend.percentage}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#e6f2ea]">
                    <div
                      className="h-full rounded-full bg-[#067134]"
                      style={{ width: `${trend.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}