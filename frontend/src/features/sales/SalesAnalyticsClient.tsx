"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  IndianRupee,
  Minus,
  Plus,
  ShoppingCart,
  TrendingUp,
} from "lucide-react";

import { useShopkeeperWorkspace } from "@/components/shopkeeper/ShopkeeperShell";
import {
  BASE_MONTHLY_TOTALS,
  INITIAL_CHART_DATA,
  INITIAL_SALES_LEDGER,
  INITIAL_SALE_PRODUCTS,
  INITIAL_TOP_PRODUCTS,
  SALES_CATEGORIES,
} from "./mockData";
import type {
  ChartPeriod,
  PaymentMode,
  RevenueChartPoint,
  SaleEntry,
  SaleProductOption,
  SalesCategory,
  SalesFilterTab,
  TopSellingProduct,
} from "./types";

import {
  fetchShopProducts,
  type Product,
  type ProductVariant,
} from "@/lib/api/catalogue";import { ApiError } from "@/lib/api/client";
import { getShopInventory } from "@/lib/api/inventory";
import { isUuid } from "@/lib/api/location";
import {
  createSale,
  getShopSales,
  type SaleRecordOut,
} from "@/lib/api/sales";
import {
  buildLiveSalesView,
  ZERO_SALES_TOTALS,
  type SalesTotals,
} from "./liveSalesHelpers";

const LEDGER_PER_PAGE = 4;

function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function formatAxisTick(amount: number): string {
  if (amount === 0) return "₹0";
  if (amount >= 1000) {
    const k = amount / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `₹${amount}`;
}

function getCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function SalesAnalyticsClient() {
  const { searchQuery, activeShop } = useShopkeeperWorkspace();
  const activeShopId = activeShop?.id;
  const quickEntryRef = useRef<HTMLDivElement | null>(null);

  const [products, setProducts] = useState<SaleProductOption[]>(
    INITIAL_SALE_PRODUCTS,
  );
  const [ledger, setLedger] = useState<SaleEntry[]>(INITIAL_SALES_LEDGER);
  const [chartData, setChartData] =
    useState<Record<ChartPeriod, RevenueChartPoint[]>>(INITIAL_CHART_DATA);
  const [topProducts, setTopProducts] =
    useState<TopSellingProduct[]>(INITIAL_TOP_PRODUCTS);

  const [baseTotals, setBaseTotals] = useState<SalesTotals>(
    BASE_MONTHLY_TOTALS,
  );
  const [hasLiveSales, setHasLiveSales] = useState(false);

  // Session increments added on top of BASE_MONTHLY_TOTALS
  const [sessionStats, setSessionStats] = useState({
    revenue: 0,
    salesCount: 0,
    todayCount: 0,
    upiCount: 0,
    cashCount: 0,
    unitsSold: 0,
    grossProfit: 0,
  });

  // Filters & UI state
  const [activeTab, setActiveTab] = useState<SalesFilterTab>("all");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | SalesCategory
  >("all");
  const [chartPeriod, setChartPeriod] = useState<ChartPeriod>("7D");
  const [activeBarIndex, setActiveBarIndex] = useState<number>(6);
  const [currentPage, setCurrentPage] = useState(1);

  // Quick Sale Entry form state
  const [selectedProductId, setSelectedProductId] = useState<string>(
    INITIAL_SALE_PRODUCTS[0].id,
  );
  const [quantity, setQuantity] = useState<number>(2);
  const [unitPrice, setUnitPrice] = useState<number>(
    INITIAL_SALE_PRODUCTS[0].unitPrice,
  );
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("UPI");
  const [highlightEntryCard, setHighlightEntryCard] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isRecordingSale, setIsRecordingSale] = useState(false);

  useEffect(() => {
    if (!activeShopId || !isUuid(activeShopId)) return;
    let cancelled = false;

    Promise.all([
      getShopInventory(activeShopId).catch(() => null),
      fetchShopProducts(activeShopId, { includeInactive: true }).catch(
        () => null,
      ),
      getShopSales(activeShopId).catch(() => null),
    ]).then(([inventoryList, catalogueProducts, salesList]) => {
      if (cancelled) return;

      const costByVariant: Record<string, number> = {};

      if (inventoryList && inventoryList.length > 0) {
        const byVariant = new Map<
          string,
          { product: Product; variant: ProductVariant }
        >();
        for (const p of catalogueProducts ?? []) {
          for (const v of p.variants) {
            byVariant.set(v.id, { product: p, variant: v });
          }
        }

        const mapped: SaleProductOption[] = inventoryList.map((inv) => {
          const match = byVariant.get(inv.variant_id);
          const prod = match?.product;
          const variant = match?.variant;
          const variantSuffix =
            variant &&
            variant.variant_label &&
            variant.variant_label !== "Standard"
              ? ` (${variant.variant_label})`
              : "";

          const price = Math.round(Number(inv.selling_price ?? 0));
          const cost = Math.round(Number(inv.purchase_price ?? price * 0.8));
          const stock = Math.max(
            0,
            Math.floor(Number(inv.stock_quantity ?? 0)),
          );
          costByVariant[inv.variant_id] = cost;

          return {
            id: inv.variant_id,
            inventoryId: inv.id,
            name: prod
              ? `${prod.name}${variantSuffix}`
              : `Item ${inv.variant_id.slice(0, 6)}`,
            brand: prod?.brand ?? "Local Store",
            category: "Staples & Grains",
            unitPrice: price > 0 ? price : 1,
            costPrice: cost,
            currentStock: stock,
          };
        });

        setProducts(mapped);
        setSelectedProductId(mapped[0].id);
        setUnitPrice(mapped[0].unitPrice);
        setQuantity(mapped[0].currentStock > 0 ? 1 : 0);
      }

      if (salesList && salesList.length > 0) {
        const view = buildLiveSalesView(salesList, costByVariant);
        setBaseTotals(view.baseTotals);
        setSessionStats(ZERO_SALES_TOTALS);
        setLedger(view.ledger);
        setChartData(view.chartData);
        setTopProducts(view.topProducts);
        setHasLiveSales(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeShopId]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const selectedProduct =
    products.find((p) => p.id === selectedProductId) ?? products[0];

  const handleProductSelect = (nextId: string) => {
    setSelectedProductId(nextId);
    const found = products.find((p) => p.id === nextId);
    if (found) {
      setUnitPrice(found.unitPrice);
      setQuantity(found.currentStock > 0 ? 1 : 0);
    }
  };

  // Live KPIs
  const kpi = useMemo(() => {
    const totalRevenue = baseTotals.revenue + sessionStats.revenue;
    const totalSalesCount = baseTotals.salesCount + sessionStats.salesCount;
    const todayCount = baseTotals.todayCount + sessionStats.todayCount;
    const upiCount = baseTotals.upiCount + sessionStats.upiCount;
    const cashCount = baseTotals.cashCount + sessionStats.cashCount;
    const unitsSold =
      Math.round((baseTotals.unitsSold + sessionStats.unitsSold) * 100) / 100;
    const grossProfit = baseTotals.grossProfit + sessionStats.grossProfit;

    const avgOrderValue =
      totalSalesCount > 0 ? Math.round(totalRevenue / totalSalesCount) : 0;
    const avgUnitsPerDay = (unitsSold / 30).toFixed(1);
    const marginPct =
      totalRevenue > 0 ? ((grossProfit / totalRevenue) * 100).toFixed(1) : "0.0";

    return {
      totalRevenue,
      totalSalesCount,
      todayCount,
      upiCount,
      cashCount,
      unitsSold,
      grossProfit,
      avgOrderValue,
      avgUnitsPerDay,
      marginPct,
    };
  }, [baseTotals, sessionStats]);

  // Filtered Ledger
  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return ledger.filter((entry) => {
      if (activeTab === "today" && !entry.isToday) return false;
      if (activeTab === "upi" && entry.paymentMode !== "UPI") return false;
      if (activeTab === "cash" && entry.paymentMode !== "Cash") return false;

      if (categoryFilter !== "all" && entry.category !== categoryFilter) {
        return false;
      }

      if (q) {
        const matches =
          entry.productName.toLowerCase().includes(q) ||
          entry.brand.toLowerCase().includes(q) ||
          entry.category.toLowerCase().includes(q) ||
          entry.paymentMode.toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });
  }, [ledger, activeTab, categoryFilter, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredLedger.length / LEDGER_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * LEDGER_PER_PAGE;
  const paginatedLedger = filteredLedger.slice(
    startIdx,
    startIdx + LEDGER_PER_PAGE,
  );

  // Active Chart Calculations
  const activeSeries = chartData[chartPeriod];
  const safeBarIndex = Math.min(activeBarIndex, activeSeries.length - 1);
  const activeBarPoint = activeSeries[safeBarIndex];

  const chartMaxTotal = useMemo(() => {
    const rawMax = Math.max(
      ...activeSeries.map((pt) => pt.upiRevenue + pt.cashRevenue),
      1000,
    );
    const step = rawMax > 20000 ? 10000 : rawMax > 10000 ? 4000 : 2000;
    return Math.ceil(rawMax / step) * step;
  }, [activeSeries]);

  const yAxisTicks = [
    chartMaxTotal,
    Math.round(chartMaxTotal * 0.75),
    Math.round(chartMaxTotal * 0.5),
    Math.round(chartMaxTotal * 0.25),
    0,
  ];

  // Quick Sale Entry live preview
  const safeQty = Math.max(0, Math.floor(quantity));
  const safeUnitPrice = Math.max(0, Math.round(unitPrice));
  const saleTotal = safeQty * safeUnitPrice;
  const stockAfterSale = Math.max(0, selectedProduct.currentStock - safeQty);
  const exceedsStock = safeQty > selectedProduct.currentStock;

  const handleRecordSale = async (e: React.FormEvent) => {
    e.preventDefault();

    if (safeQty <= 0 || safeUnitPrice <= 0) {
      showToast("Enter a valid quantity and unit price.");
      return;
    }

    if (exceedsStock) {
      showToast(
        `Only ${selectedProduct.currentStock} units available for ${selectedProduct.name}.`,
      );
      return;
    }

    let nextRemainingStock = stockAfterSale;
    let recordedTotal = saleTotal;
    let recordedId = `sale-${Date.now()}`;
    let didPersistLive = false;

    if (
      activeShopId &&
      isUuid(activeShopId) &&
      selectedProduct.inventoryId &&
      isUuid(selectedProduct.inventoryId)
    ) {
      setIsRecordingSale(true);
      try {
        const res = await createSale({
          shop_id: activeShopId,
          payment_method: paymentMode.toUpperCase(),
          items: [
            {
              inventory_id: selectedProduct.inventoryId,
              quantity: safeQty,
              unit_price: safeUnitPrice,
            },
          ],
        });
        didPersistLive = true;
        recordedId = res.sale_id;
        recordedTotal = Math.round(Number(res.total_amount ?? saleTotal));
        const itemOut = res.items[0];
        if (itemOut && typeof itemOut.remaining_stock === "number") {
          nextRemainingStock = Math.max(0, Math.floor(itemOut.remaining_stock));
        }
      } catch (err) {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not record sale right now.",
        );
        setIsRecordingSale(false);
        return;
      } finally {
        setIsRecordingSale(false);
      }
    }

    if (didPersistLive && !hasLiveSales && activeShopId) {
      const synthetic: SaleRecordOut = {
        id: recordedId,
        shop_id: activeShopId,
        variant_id: selectedProduct.id,
        product_name: selectedProduct.name,
        brand: selectedProduct.brand,
        variant_name: null,
        quantity_sold: safeQty,
        unit_selling_price: safeUnitPrice,
        line_total: recordedTotal,
        source: "MANUAL",
        payment_method: paymentMode.toUpperCase(),
        sold_at: new Date().toISOString(),
      };
      const view = buildLiveSalesView([synthetic], {
        [selectedProduct.id]: selectedProduct.costPrice,
      });
      setBaseTotals(view.baseTotals);
      setSessionStats(ZERO_SALES_TOTALS);
      setLedger(view.ledger);
      setChartData(view.chartData);
      setTopProducts(view.topProducts);
      setHasLiveSales(true);
      setCurrentPage(1);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === selectedProduct.id
            ? { ...p, currentStock: nextRemainingStock }
            : p,
        ),
      );
      setQuantity(nextRemainingStock > 0 ? 1 : 0);
      showToast(
        `Sale recorded: ${selectedProduct.name} (${formatInr(recordedTotal)} via ${paymentMode}).`,
      );
      return;
    }

    const estimatedProfit = Math.max(
      0,
      (safeUnitPrice - selectedProduct.costPrice) * safeQty,
    );

    const newEntry: SaleEntry = {
      id: recordedId,
      productId: selectedProduct.id,
      productName: selectedProduct.name,
      brand: selectedProduct.brand,
      category: selectedProduct.category,
      quantity: safeQty,
      unitPrice: safeUnitPrice,
      costPrice: selectedProduct.costPrice,
      totalAmount: recordedTotal,
      paymentMode,
      timeLabel: getCurrentTimeLabel(),
      isToday: true,
    };

    setLedger((prev) => [newEntry, ...prev]);
    setCurrentPage(1);

    setProducts((prev) =>
      prev.map((p) =>
        p.id === selectedProduct.id
          ? { ...p, currentStock: nextRemainingStock }
          : p,
      ),
    );

    setSessionStats((prev) => ({
      revenue: prev.revenue + recordedTotal,
      salesCount: prev.salesCount + 1,
      todayCount: prev.todayCount + 1,
      upiCount: prev.upiCount + (paymentMode === "UPI" ? 1 : 0),
      cashCount: prev.cashCount + (paymentMode === "Cash" ? 1 : 0),
      unitsSold: prev.unitsSold + safeQty,
      grossProfit: prev.grossProfit + estimatedProfit,
    }));

    setChartData((prev) => {
      const updateLast = (series: RevenueChartPoint[]) =>
        series.map((pt, idx) => {
          if (idx !== series.length - 1) return pt;
          return {
            ...pt,
            upiRevenue:
              pt.upiRevenue + (paymentMode === "UPI" ? recordedTotal : 0),
            cashRevenue:
              pt.cashRevenue + (paymentMode === "Cash" ? recordedTotal : 0),
          };
        });

      return {
        "7D": updateLast(prev["7D"]),
        "30D": updateLast(prev["30D"]),
        "90D": updateLast(prev["90D"]),
      };
    });

    setTopProducts((prev) => {
      const exists = prev.some((tp) => tp.productId === selectedProduct.id);
      if (exists) {
        return prev
          .map((tp) =>
            tp.productId === selectedProduct.id
              ? {
                  ...tp,
                  unitsSold: tp.unitsSold + safeQty,
                  revenue: tp.revenue + recordedTotal,
                }
              : tp,
          )
          .sort((a, b) => b.unitsSold - a.unitsSold);
      }
      return [
        ...prev,
        {
          productId: selectedProduct.id,
          name: selectedProduct.name,
          unitsSold: safeQty,
          revenue: recordedTotal,
        },
      ]
        .sort((a, b) => b.unitsSold - a.unitsSold)
        .slice(0, 4);
    });

    setQuantity(nextRemainingStock > 0 ? 1 : 0);
    showToast(
      `Sale recorded: ${selectedProduct.name} (${formatInr(recordedTotal)} via ${paymentMode}).`,
    );
  };

  const handleFocusQuickEntry = () => {
    quickEntryRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setHighlightEntryCard(true);
    setTimeout(() => setHighlightEntryCard(false), 1200);
  };

  const handleExportCsv = () => {
    const header = "Product,Brand,Category,Qty,Unit Price (INR),Total (INR),Payment Mode,Time\n";
    const rows = filteredLedger
      .map(
        (entry) =>
          `"${entry.productName}","${entry.brand}","${entry.category}",${entry.quantity},${entry.unitPrice},${entry.totalAmount},"${entry.paymentMode}","${entry.timeLabel}"`,
      )
      .join("\n");

    const blob = new Blob([header + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "krishna-kirana-sales.csv";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Sales ledger exported as CSV.");
  };

  const maxTopUnits = Math.max(...topProducts.map((p) => p.unitsSold), 1);

  return (
    <div className="mx-auto max-w-[1280px] space-y-5">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0d1410] px-4 py-2.5 text-[13px] font-medium text-white shadow-xl">
          <Check size={15} className="text-[#4ade80]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 4 KPI STAT CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Total Sales Revenue */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <IndianRupee size={15} className="text-[#067134]" />
              <span>Total Sales Revenue</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              +14.2% vs last mo
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {formatInr(kpi.totalRevenue)}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Across {kpi.totalSalesCount} recorded sales
          </p>
        </div>

        {/* Units Sold */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <BarChart3 size={16} className="text-[#067134]" />
            <span>Units Sold</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {kpi.unitsSold} units
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Avg {kpi.avgUnitsPerDay} units / day
          </p>
        </div>

        {/* Average Order Value */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <ShoppingCart size={16} className="text-[#067134]" />
              <span>Average Order Value</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              +₹18 higher
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {formatInr(kpi.avgOrderValue)}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">Per customer sale</p>
        </div>

        {/* Est. Gross Profit */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <TrendingUp size={16} className="text-[#067134]" />
              <span>Est. Gross Profit</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              {kpi.marginPct}% margin
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {formatInr(kpi.grossProfit)}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Based on cost prices
          </p>
        </div>
      </section>

      {/* FILTER & ACTION TOOLBAR */}
      <section className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e6ede8] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "all" as const, label: `All Sales (${kpi.totalSalesCount})` },
            { key: "today" as const, label: `Today (${kpi.todayCount})` },
            { key: "upi" as const, label: `UPI (${kpi.upiCount})` },
            { key: "cash" as const, label: `Cash (${kpi.cashCount})` },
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
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as "all" | SalesCategory);
                setCurrentPage(1);
              }}
              aria-label="Filter by category"
              className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-3.5 pr-8 text-[13px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
            >
              <option value="all">Category: All</option>
              {SALES_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <ChevronDown
              size={14}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#556259]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#dce4de] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
          >
            <Download size={14} />
            Export Sales CSV
          </button>

          <button
            type="button"
            onClick={handleFocusQuickEntry}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#067134] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#055c2a]"
          >
            <Plus size={15} strokeWidth={2.4} />
            Record Sale
          </button>
        </div>
      </section>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: CHART + SALES LEDGER (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* DAILY SALES REVENUE CHART */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
                  Daily Sales Revenue
                </h2>
                <p className="mt-0.5 text-[13px] text-[#5c6860]">
                  Revenue trend across UPI and Cash sales
                </p>
              </div>

              <div className="flex items-center gap-3">
                {/* Legend */}
                <div className="hidden items-center gap-3 text-[12px] text-[#556259] sm:flex">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#067134]" />
                    Total / UPI
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-xs bg-[#7ec89a]" />
                    Cash
                  </span>
                </div>

                {/* Period Toggle */}
                <div className="inline-flex rounded-[10px] border border-[#dce4de] bg-[#fafcfa] p-0.5">
                  {(["7D", "30D", "90D"] as const).map((period) => {
                    const active = chartPeriod === period;
                    return (
                      <button
                        key={period}
                        type="button"
                        onClick={() => {
                          setChartPeriod(period);
                          setActiveBarIndex(chartData[period].length - 1);
                        }}
                        className={`rounded-[8px] px-3 py-1 text-[12px] font-semibold transition ${
                          active
                            ? "bg-[#067134] text-white"
                            : "text-[#39453e] hover:text-[#067134]"
                        }`}
                      >
                        {period}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Active Bar Summary Tooltip Pill */}
            {activeBarPoint && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-[#142019] px-4 py-2.5 text-[12.5px] text-white">
                <span className="font-semibold">
                  {activeBarPoint.fullLabel}:{" "}
                  {formatInr(
                    activeBarPoint.upiRevenue + activeBarPoint.cashRevenue,
                  )}
                </span>
                <span className="text-[#c5dcd0]">
                  {formatInr(activeBarPoint.upiRevenue)} UPI •{" "}
                  {formatInr(activeBarPoint.cashRevenue)} Cash
                </span>
              </div>
            )}

            {/* Bar Chart Area */}
            <div className="mt-6 flex gap-3">
              {/* Y-Axis Labels */}
              <div className="flex h-[200px] w-10 shrink-0 flex-col justify-between pb-6 text-right text-[11.5px] font-medium text-[#66736b]">
                {yAxisTicks.map((tick) => (
                  <span key={tick}>{formatAxisTick(tick)}</span>
                ))}
              </div>

              {/* Grid & Bars */}
              <div className="relative flex-1">
                {/* Horizontal Guide Lines */}
                <div className="pointer-events-none absolute inset-x-0 top-0 flex h-[176px] flex-col justify-between">
                  {yAxisTicks.map((tick) => (
                    <div
                      key={tick}
                      className="w-full border-t border-dashed border-[#ebf0ed]"
                    />
                  ))}
                </div>

                {/* Columns */}
                <div className="relative z-10 grid h-[200px] items-end gap-2 sm:gap-4"
                  style={{
                    gridTemplateColumns: `repeat(${activeSeries.length}, minmax(0, 1fr))`,
                  }}
                >
                  {activeSeries.map((pt, idx) => {
                    const total = pt.upiRevenue + pt.cashRevenue;
                    const totalPct = Math.max(
                      12,
                      Math.round((total / chartMaxTotal) * 100),
                    );
                    const cashPct = Math.max(
                      8,
                      Math.round((pt.cashRevenue / chartMaxTotal) * 100),
                    );
                    const isSelected = idx === safeBarIndex;

                    return (
                      <button
                        key={pt.label}
                        type="button"
                        onMouseEnter={() => setActiveBarIndex(idx)}
                        onClick={() => setActiveBarIndex(idx)}
                        className="group flex h-full flex-col items-center justify-end focus:outline-none"
                      >
                        <span
                          className={`mb-1.5 text-[11.5px] font-semibold transition ${
                            isSelected
                              ? "text-[#067134]"
                              : "text-[#39453e] group-hover:text-[#067134]"
                          }`}
                        >
                          {formatInr(total)}
                        </span>

                        <div className="flex h-[152px] w-full items-end justify-center gap-1 sm:gap-1.5">
                          {/* Primary Total / UPI Bar */}
                          <div
                            className={`w-[42%] max-w-[26px] rounded-t-md transition-all duration-300 ${
                              isSelected
                                ? "bg-[#067134]"
                                : "bg-[#8ad4a5] group-hover:bg-[#3ba866]"
                            }`}
                            style={{ height: `${totalPct}%` }}
                          />

                          {/* Cash Portion Bar */}
                          <div
                            className={`w-[34%] max-w-[20px] rounded-t-md transition-all duration-300 ${
                              isSelected
                                ? "bg-[#2f9458]"
                                : "bg-[#cbead6] group-hover:bg-[#7ec89a]"
                            }`}
                            style={{ height: `${cashPct}%` }}
                          />
                        </div>

                        <span
                          className={`mt-2 text-[12px] font-medium ${
                            isSelected
                              ? "font-bold text-[#0d1410]"
                              : "text-[#66736b]"
                          }`}
                        >
                          {pt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* RECENT SALES LEDGER */}
          <div className="overflow-hidden rounded-[18px] border border-[#e6ede8] bg-white shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <div className="px-5 pb-4 pt-5 sm:px-6">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Recent Sales Ledger
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5c6860]">
                Lightweight daily sales entries synced with your inventory
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[580px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-y border-[#edf1ee] bg-[#f8fbf9] text-[12px] font-semibold text-[#556259]">
                    <th className="px-5 py-3 sm:px-6">Product</th>
                    <th className="px-4 py-3">Qty</th>
                    <th className="px-4 py-3">Amount</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-5 py-3 text-right sm:px-6">Time</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#edf1ee]">
                  {paginatedLedger.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-10 text-center text-[13.5px] text-[#5c6860]"
                      >
                        No sales entries match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedLedger.map((entry) => (
                      <tr
                        key={entry.id}
                        className="transition hover:bg-[#fafcfa]"
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="font-semibold text-[#0d1410]">
                            {entry.productName}
                          </p>
                          <p className="text-[12px] text-[#66736b]">
                            {entry.brand}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-[#28342d]">
                          {entry.quantity}{" "}
                          {entry.quantity === 1 ? "unit" : "units"}
                        </td>

                        <td className="px-4 py-3.5 font-bold text-[#0d1410]">
                          {formatInr(entry.totalAmount)}
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                              entry.paymentMode === "UPI"
                                ? "bg-[#e3f5e8] text-[#067134]"
                                : "bg-[#eff2f0] text-[#4f5c54]"
                            }`}
                          >
                            {entry.paymentMode}
                          </span>
                        </td>

                        <td className="px-5 py-3.5 text-right text-[13px] text-[#556259] sm:px-6">
                          {entry.timeLabel}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="flex items-center justify-between border-t border-[#edf1ee] px-5 py-3.5 text-[12.5px] text-[#556259] sm:px-6">
              <span>
                {filteredLedger.length === 0
                  ? "Showing 0 entries"
                  : `Showing ${startIdx + 1}–${Math.min(
                      startIdx + LEDGER_PER_PAGE,
                      filteredLedger.length,
                    )} of ${filteredLedger.length} recent entries`}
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
        </div>

        {/* RIGHT COLUMN: QUICK SALE ENTRY + TOP PRODUCTS (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          {/* QUICK SALE ENTRY */}
          <div
            ref={quickEntryRef}
            className={`rounded-[18px] border bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)] transition ${
              highlightEntryCard
                ? "border-[#067134] ring-2 ring-[#067134]/20"
                : "border-[#e6ede8]"
            }`}
          >
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Quick Sale Entry
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
              Log a sale &amp; auto-deduct stock
            </p>

            <form onSubmit={handleRecordSale} className="mt-4 space-y-4">
              {/* Product Select */}
              <div>
                <label
                  htmlFor="sale-product-select"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Product
                </label>
                <div className="relative">
                  <select
                    id="sale-product-select"
                    value={selectedProduct.id}
                    onChange={(e) => handleProductSelect(e.target.value)}
                    className="h-[42px] w-full cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white pl-3.5 pr-9 text-[13.5px] font-medium text-[#101813] outline-none focus:border-[#067134]"
                  >
                    {products.map((prod) => (
                      <option key={prod.id} value={prod.id}>
                        {prod.name} (₹{prod.unitPrice})
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={15}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#556259]"
                  />
                </div>
              </div>

              {/* Quantity & Unit Price */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sale-qty-input"
                    className="mb-1.5 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Quantity
                  </label>
                  <div className="flex h-[42px] items-center overflow-hidden rounded-[10px] border border-[#dce4de] bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(0, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-full w-9 shrink-0 items-center justify-center text-[#2c3830] hover:bg-[#f4f8f5]"
                    >
                      <Minus size={14} />
                    </button>
                    <input
                      id="sale-qty-input"
                      type="number"
                      min={0}
                      max={selectedProduct.currentStock}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-full w-full min-w-0 border-x border-[#e6ece8] text-center text-[14px] font-bold text-[#0d1410] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) =>
                          Math.min(selectedProduct.currentStock, q + 1),
                        )
                      }
                      aria-label="Increase quantity"
                      className="flex h-full w-9 shrink-0 items-center justify-center text-[#2c3830] hover:bg-[#f4f8f5]"
                    >
                      <Plus size={14} />
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="sale-unit-price"
                    className="mb-1.5 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Unit Price (₹)
                  </label>
                  <input
                    id="sale-unit-price"
                    type="number"
                    min={1}
                    value={unitPrice}
                    onChange={(e) =>
                      setUnitPrice(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134]"
                  />
                </div>
              </div>

              {/* Payment Mode Toggle */}
              <div>
                <span className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]">
                  Payment Mode
                </span>
                <div
                  role="tablist"
                  aria-label="Payment mode"
                  className="grid grid-cols-2 rounded-[10px] border border-[#dce4de] bg-[#fafcfa] p-1"
                >
                  {(["UPI", "Cash"] as const).map((mode) => {
                    const active = paymentMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPaymentMode(mode)}
                        className={`rounded-[8px] py-2 text-[13px] font-semibold transition ${
                          active
                            ? "bg-[#067134] text-white shadow-xs"
                            : "text-[#2c3830] hover:text-[#067134]"
                        }`}
                      >
                        {mode}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Summary Strip */}
              <div
                className={`rounded-[10px] px-3.5 py-2.5 text-[12.5px] font-semibold ${
                  exceedsStock || selectedProduct.currentStock === 0
                    ? "bg-[#fde8e8] text-[#b42318]"
                    : "bg-[#e9f6ec] text-[#067134]"
                }`}
              >
                {selectedProduct.currentStock === 0
                  ? "Out of stock — restock this item in Inventory first."
                  : exceedsStock
                    ? `Only ${selectedProduct.currentStock} units currently in stock.`
                    : `Sale Total: ${formatInr(saleTotal)} • Stock after sale: ${stockAfterSale} ${
                        stockAfterSale === 1 ? "unit" : "units"
                      }`}
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={
                  isRecordingSale ||
                  selectedProduct.currentStock === 0 ||
                  exceedsStock ||
                  safeQty <= 0
                }
                className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#067134] text-[14px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isRecordingSale ? "Recording..." : "Record Sale"}
                <ArrowRight size={15} strokeWidth={2.3} />
              </button>
            </form>
          </div>

          {/* TOP SELLING PRODUCTS */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Top Selling Products
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
              Highest volume products this month
            </p>

            <div className="mt-4 space-y-4">
              {topProducts.map((item) => {
                const widthPct = Math.max(
                  14,
                  Math.round((item.unitsSold / maxTopUnits) * 100),
                );
                return (
                  <div key={item.productId}>
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="truncate font-semibold text-[#0d1410]">
                        {item.name}
                      </span>
                      <span className="shrink-0 text-[12px] font-medium text-[#556259]">
                        {item.unitsSold} units • {formatInr(item.revenue)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#e6f2ea]">
                      <div
                        className="h-full rounded-full bg-[#067134] transition-all duration-300"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}