"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Download,
  Eye,
  IndianRupee,
  Lightbulb,
  MessageSquare,
  Minus,
  Plus,
  Printer,
  RefreshCw,
  Send,
  X,
} from "lucide-react";

import { useShopkeeperWorkspace } from "@/components/shopkeeper/ShopkeeperShell";
import {
  fetchShopProducts,
  type Product,
  type ProductVariant,
} from "@/lib/api/catalogue";
import { ApiError } from "@/lib/api/client";
import { getShopEnquiries, updateEnquiryStatus } from "@/lib/api/enquiries";
import {
  getShopInventory,
  upsertInventory,
  type InventoryResponse,
} from "@/lib/api/inventory";
import { isUuid } from "@/lib/api/location";
import {
  DEMO_SHOP,
  INITIAL_DEMAND_ROWS,
  INITIAL_INQUIRIES,
  INITIAL_RECOMMENDATIONS,
  KPI_BY_RANGE,
  LOCAL_SEARCH_TRENDS,
} from "./dashboardMockData";
import type {
  CustomerInquiryItem,
  DemandStockRow,
  SmartRecommendationItem,
  StockStatus,
} from "./dashboardTypes";
import { buildUpsertFromRaw, formatRelativeTime } from "./liveHelpers";

type InventoryMap = Map<string, InventoryResponse>;

function computeStockStatus(units: number | null): StockStatus {
  if (units === null) return "not_listed";
  if (units <= 0) return "out_of_stock";
  if (units <= 4) return "low_stock";
  return "in_stock";
}

function StatusBadge({ status }: { status: StockStatus }) {
  if (status === "in_stock") {
    return (
      <span className="inline-flex rounded-full bg-[#e3f5e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
        In stock
      </span>
    );
  }
  if (status === "low_stock") {
    return (
      <span className="inline-flex rounded-full bg-[#fef3d6] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#9a6310]">
        Low Stock
      </span>
    );
  }
  if (status === "out_of_stock") {
    return (
      <span className="inline-flex rounded-full bg-[#fde8e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#b42318]">
        Out of Stock
      </span>
    );
  }
  return (
    <span className="inline-flex rounded-full bg-[#eff2f0] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#556259]">
      Not Listed
    </span>
  );
}

export default function ShopkeeperDashboardClient() {
  const {
    session,
    searchQuery,
    isStoreOpen,
    dateRange,
    setListedProductsCount,
    setPendingInquiriesCount,
    activeShop,
  } = useShopkeeperWorkspace();
  const activeShopId = activeShop?.id;

  const [rows, setRows] = useState<DemandStockRow[]>(INITIAL_DEMAND_ROWS);
  const [inquiries, setInquiries] =
    useState<CustomerInquiryItem[]>(INITIAL_INQUIRIES);
  const [recommendations, setRecommendations] = useState<
    SmartRecommendationItem[]
  >(INITIAL_RECOMMENDATIONS);

  // Quick Stock Modal state
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [editingRowId, setEditingRowId] = useState<string>(
    INITIAL_DEMAND_ROWS[0].id,
  );
  const [draftStockQty, setDraftStockQty] = useState<number>(8);

  // Inline Inquiry Reply state
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [showAllInquiries, setShowAllInquiries] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const rawInventoryRef = useRef<InventoryMap>(new Map());
  const [hasLiveInventory, setHasLiveInventory] = useState(false);
  const [hasLiveEnquiries, setHasLiveEnquiries] = useState(false);
  const [isSavingStock, setIsSavingStock] = useState(false);
  const [replyingBusyId, setReplyingBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeShopId || !isUuid(activeShopId)) return;
    let cancelled = false;

    Promise.all([
      getShopInventory(activeShopId).catch(() => null),
      fetchShopProducts(activeShopId, { includeInactive: true }).catch(
        () => null,
      ),
      getShopEnquiries(activeShopId).catch(() => null),
    ]).then(([inventoryList, catalogueProducts, enquiryList]) => {
      if (cancelled) return;

      if (inventoryList && inventoryList.length > 0) {
        const rawMap: InventoryMap = new Map();
        for (const inv of inventoryList) rawMap.set(inv.id, inv);
        rawInventoryRef.current = rawMap;

        const byVariant = new Map<
          string,
          { product: Product; variant: ProductVariant }
        >();
        for (const p of catalogueProducts ?? []) {
          for (const v of p.variants) {
            byVariant.set(v.id, { product: p, variant: v });
          }
        }

        const mappedRows: DemandStockRow[] = inventoryList.map((inv) => {
          const match = byVariant.get(inv.variant_id);
          const prod = match?.product;
          const variant = match?.variant;
          const variantSuffix =
            variant &&
            variant.variant_label &&
            variant.variant_label !== "Standard"
              ? ` (${variant.variant_label})`
              : "";

          const qty = Math.max(0, Math.floor(Number(inv.stock_quantity ?? 0)));
          const minLevel = Math.max(
            1,
            Math.floor(Number(inv.minimum_stock ?? 4)),
          );
          const status: StockStatus =
            qty <= 0
              ? "out_of_stock"
              : qty <= minLevel
                ? "low_stock"
                : "in_stock";

          return {
            id: inv.id,
            productName: prod
              ? `${prod.name}${variantSuffix}`
              : `Item ${inv.variant_id.slice(0, 6)}`,
            brand: prod?.brand ?? "Local Store",
            localDemandLabel: inv.is_public ? "Listed publicly" : "Hidden",
            stockUnits: qty,
            status,
            sellingPrice: Math.round(Number(inv.selling_price ?? 0)),
          };
        });

        setRows(mappedRows);
        setEditingRowId(mappedRows[0].id);
        setListedProductsCount(mappedRows.length);
        setHasLiveInventory(true);
      }

      if (enquiryList) {
        const mappedEnquiries: CustomerInquiryItem[] = enquiryList.map(
          (enq) => {
            const upper = enq.status.toUpperCase();
            return {
              id: enq.id,
              question: enq.message,
              customerName: enq.customer_name,
              distanceLabel: enq.customer_phone ?? "Customer",
              timeAgo: formatRelativeTime(enq.created_at),
              replied: upper !== "NEW" && upper !== "OPEN",
            };
          },
        );

        setInquiries(mappedEnquiries);
        setPendingInquiriesCount(
          mappedEnquiries.filter((i) => !i.replied).length,
        );
        setHasLiveEnquiries(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeShopId, setListedProductsCount, setPendingInquiriesCount]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const ownerFirstName = useMemo(() => {
    if (!session?.email) return DEMO_SHOP.ownerFirstName;
    const raw = session.email.split("@")[0].split(/[._-]/)[0];
    if (!raw) return DEMO_SHOP.ownerFirstName;
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, [session?.email]);

  const kpi = KPI_BY_RANGE[dateRange];

  const shopName = activeShop?.name ?? DEMO_SHOP.name;
  const shopAddress = activeShop
    ? `${activeShop.address_line}, ${activeShop.city}, ${activeShop.state}`
    : DEMO_SHOP.fullAddress;
  const totalInquiriesDisplay = hasLiveEnquiries
    ? inquiries.length
    : kpi.totalInquiries;

  const lowStockCount = useMemo(() => {
    const count = rows.filter(
      (r) => r.status === "low_stock" || r.status === "out_of_stock",
    ).length;
    return hasLiveInventory ? count : count + 4;
  }, [rows, hasLiveInventory]);

  const pendingInquiries = useMemo(
    () => inquiries.filter((inq) => !inq.replied),
    [inquiries],
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const visibleRows = useMemo(() => {
    if (!normalizedSearch) return rows;
    return rows.filter(
      (r) =>
        r.productName.toLowerCase().includes(normalizedSearch) ||
        r.brand.toLowerCase().includes(normalizedSearch) ||
        r.localDemandLabel.toLowerCase().includes(normalizedSearch),
    );
  }, [rows, normalizedSearch]);

  const visibleInquiries = useMemo(() => {
    const filtered = normalizedSearch
      ? inquiries.filter(
          (inq) =>
            inq.question.toLowerCase().includes(normalizedSearch) ||
            inq.customerName.toLowerCase().includes(normalizedSearch),
        )
      : inquiries;
    return showAllInquiries ? filtered : filtered.slice(0, 3);
  }, [inquiries, normalizedSearch, showAllInquiries]);

  const openStockModalForRow = (row: DemandStockRow) => {
    setEditingRowId(row.id);
    setDraftStockQty(row.stockUnits ?? 10);
    setStockModalOpen(true);
  };

  const handleSaveStock = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeQty = Math.max(0, Math.floor(draftStockQty));
    const targetRow = rows.find((r) => r.id === editingRowId);
    if (!targetRow) return;

    if (activeShopId && isUuid(activeShopId) && isUuid(targetRow.id)) {
      const raw = rawInventoryRef.current.get(targetRow.id);
      if (raw) {
        setIsSavingStock(true);
        try {
          const updated = await upsertInventory(
            buildUpsertFromRaw(raw, {
              stock_quantity: safeQty,
              note: "Quick stock update from dashboard",
            }),
          );
          rawInventoryRef.current.set(updated.id, updated);
        } catch (err) {
          showToast(
            err instanceof ApiError
              ? err.message
              : "Could not update stock right now.",
          );
          return;
        } finally {
          setIsSavingStock(false);
        }
      }
    }

    if (targetRow.status === "not_listed") {
      setListedProductsCount((c) => c + 1);
    }

    setRows((prev) =>
      prev.map((row) =>
        row.id === editingRowId
          ? {
              ...row,
              stockUnits: safeQty,
              status: computeStockStatus(safeQty),
            }
          : row,
      ),
    );

    setStockModalOpen(false);
    showToast("Stock updated successfully.");
  };

  const handleAddRowToShop = (row: DemandStockRow) => {
    setRows((prev) =>
      prev.map((item) =>
        item.id === row.id
          ? { ...item, stockUnits: 10, status: "in_stock" }
          : item,
      ),
    );
    setListedProductsCount((c) => c + 1);
    showToast(`${row.productName} added to your shop (10 units).`);
  };

  const handleSendReply = async (inqId: string) => {
    const text = replyDraft.trim();
    if (!text) return;

    if (isUuid(inqId)) {
      setReplyingBusyId(inqId);
      try {
        await updateEnquiryStatus(inqId, "REPLIED");
      } catch (err) {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not mark enquiry as replied.",
        );
        return;
      } finally {
        setReplyingBusyId(null);
      }
    }

    setInquiries((prev) =>
      prev.map((item) =>
        item.id === inqId
          ? { ...item, replied: true, replyText: text }
          : item,
      ),
    );
    setPendingInquiriesCount((c) => Math.max(0, c - 1));
    setReplyingId(null);
    setReplyDraft("");
    showToast(
      isUuid(inqId) ? "Enquiry marked as replied." : "Reply sent to customer.",
    );
  };

  const handleAddRecommendation = (rec: SmartRecommendationItem) => {
    if (rec.added) return;
    setRecommendations((prev) =>
      prev.map((item) =>
        item.id === rec.id ? { ...item, added: true } : item,
      ),
    );
    setRows((prev) => [
      ...prev,
      {
        id: rec.id,
        productName: rec.productName,
        brand: rec.brand,
        localDemandLabel: `${rec.localSearches} local searches`,
        stockUnits: 12,
        status: "in_stock",
        sellingPrice: rec.suggestedPrice,
      },
    ]);
    setListedProductsCount((c) => c + 1);
    showToast(`${rec.productName} added to your inventory.`);
  };

  const handleExportCsv = () => {
    const header = "Product,Brand,Selling Price (INR),Stock Units,Status\n";
    const csvBody = rows
      .map(
        (r) =>
          `"${r.productName}","${r.brand}",${r.sellingPrice},${
            r.stockUnits ?? "Not Stocked"
          },"${r.status}"`,
      )
      .join("\n");

    const blob = new Blob([header + csvBody], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeShop?.id ?? DEMO_SHOP.id}-stock-sheet.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Stock sheet exported as CSV.");
  };

  const editingRow = rows.find((r) => r.id === editingRowId) ?? rows[0];

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      {/* Subtle Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0d1410] px-4 py-2.5 text-[13px] font-medium text-white shadow-xl">
          <Check size={15} className="text-[#4ade80]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* WELCOME BANNER */}
      <section className="flex flex-col justify-between gap-5 rounded-[18px] border border-[#d6ecd9] bg-[linear-gradient(90deg,#e4f6e9_0%,#effaf2_65%,#f4fbf6_100%)] p-5 sm:flex-row sm:items-center sm:p-6">
        <div>
          <h2 className="text-[22px] font-extrabold tracking-[-0.025em] text-[#0c130f] sm:text-[26px]">
            Welcome back, {ownerFirstName}!
          </h2>
          <p className="mt-1 text-[13.5px] font-medium text-[#2c3c32]">
            {shopName} • {shopAddress}
          </p>
          <p className="mt-0.5 text-[13px] text-[#4b5e52]">
            {isStoreOpen
              ? `Your store is active and visible to shoppers within ${DEMO_SHOP.visibilityRadiusKm} km.`
              : "Your store is marked closed. Toggle Store open above when ready."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/shopkeeper/products?action=new"
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#067134] px-4 py-2.5 text-[13.5px] font-semibold text-white shadow-xs transition hover:bg-[#055c2a]"
          >
            <Plus size={16} strokeWidth={2.4} />
            Add New Product
          </Link>

          <button
            type="button"
            onClick={() => rows[0] && openStockModalForRow(rows[0])}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#c8dfd0] bg-white px-4 py-2.5 text-[13.5px] font-semibold text-[#17251d] transition hover:border-[#067134] hover:text-[#067134]"
          >
            <RefreshCw size={15} />
            Quick Update Stock
          </button>
        </div>
      </section>

      {/* 4 KPI CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Product Views */}
        <div className="flex flex-col justify-between rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <Eye size={16} className="text-[#4b574f]" />
            <span>Product Views</span>
          </div>

          <div className="mt-3 flex items-end justify-between gap-2">
            <div>
              <p className="text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
                {kpi.views}
              </p>
              <p className="mt-1 text-[12.5px] font-medium text-[#067134]">
                {kpi.viewsDelta}
              </p>
            </div>

            {/* Mini Sparkline */}
            <svg
              width="74"
              height="34"
              viewBox="0 0 74 34"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <path
                d="M2 29 L16 25 L26 27 L38 17 L49 20 L60 11 L72 6"
                stroke="#16984b"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Card 2: Customer Inquiries */}
        <div className="flex flex-col justify-between rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <MessageSquare size={16} className="text-[#4b574f]" />
            <span>Customer Inquiries</span>
          </div>

          <div className="mt-3">
            <p className="text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
              {totalInquiriesDisplay} inquiries
            </p>
            <div className="mt-1 flex items-center justify-between gap-2 text-[12.5px]">
              <span className="text-[#5c6860]">
                {pendingInquiries.length} pending
              </span>
              <a
                href="#inquiries"
                className="inline-flex items-center gap-1 font-semibold text-[#067134] hover:underline"
              >
                Review inquiries
                <ArrowRight size={13} />
              </a>
            </div>
          </div>
        </div>

        {/* Card 3: Low Stock Alerts */}
        <div className="flex flex-col justify-between rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <AlertTriangle size={16} className="text-[#c88a12]" />
              <span>Low Stock Alerts</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#fef3d6] px-2 py-0.5 text-[11px] font-semibold text-[#9a6310]">
              <AlertTriangle size={11} />
              Alert
            </span>
          </div>

          <div className="mt-3">
            <p className="text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
              {lowStockCount} items
            </p>
            <div className="mt-1 flex items-center justify-between text-[12.5px]">
              <span className="text-[#5c6860]">Restock needed</span>
              <Link
                href="/shopkeeper/inventory"
                className="font-semibold text-[#067134] hover:underline"
              >
                View stock
              </Link>
            </div>
          </div>
        </div>

        {/* Card 4: Estimated Leads Value */}
        <div className="flex flex-col justify-between rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <IndianRupee size={16} className="text-[#4b574f]" />
            <span>Estimated Leads Value</span>
          </div>

          <div className="mt-3">
            <p className="text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
              {kpi.leadsValue}
            </p>
            <div className="mt-1 flex items-center justify-between gap-2 text-[12.5px]">
              <span className="font-medium text-[#067134]">
                {kpi.leadsDelta}
              </span>
              <Link
                href="/shopkeeper/sales"
                className="font-semibold text-[#067134] hover:underline"
              >
                View revenue trends
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* MAIN 2-COLUMN WORKSPACE GRID */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols) */}
        <div className="space-y-6 lg:col-span-8">
          {/* LOCAL PRODUCT DEMAND & STOCK COMPARISON */}
          <div className="overflow-hidden rounded-[18px] border border-[#e6ede8] bg-white shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <div className="px-5 pb-4 pt-5 sm:px-6">
              <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Local Product Demand &amp; Stock Comparison
              </h3>
              <p className="mt-0.5 text-[13px] text-[#5c6860]">
                Trending products in Malviya Nagar vs your current stock
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-y border-[#edf1ee] bg-[#f8fbf9] text-[12px] font-semibold text-[#556259]">
                    <th className="px-5 py-3 sm:px-6">Product</th>
                    <th className="px-4 py-3">Local Demand</th>
                    <th className="px-4 py-3">Your Stock</th>
                    <th className="px-4 py-3">Stock Status</th>
                    <th className="px-5 py-3 text-right sm:px-6">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#edf1ee]">
                  {visibleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-10 text-center text-[13.5px] text-[#5c6860]"
                      >
                        No products match &ldquo;{searchQuery}&rdquo;.
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row) => (
                      <tr
                        key={row.id}
                        className="transition hover:bg-[#fafcfa]"
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="font-semibold text-[#0d1410]">
                            {row.productName}
                          </p>
                          <p className="text-[12px] text-[#66736b]">
                            {row.brand}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-[#2c3830]">
                          {row.localDemandLabel}
                        </td>

                        <td className="px-4 py-3.5 font-medium text-[#2c3830]">
                          {row.stockUnits === null
                            ? "Not Stocked"
                            : `${row.stockUnits} units`}
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusBadge status={row.status} />
                        </td>

                        <td className="px-5 py-3.5 text-right sm:px-6">
                          {row.status === "not_listed" ? (
                            <button
                              type="button"
                              onClick={() => handleAddRowToShop(row)}
                              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#067134] transition hover:underline"
                            >
                              <Plus size={14} />
                              Add to Shop
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openStockModalForRow(row)}
                              className="rounded-lg border border-[#d6e0d9] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
                            >
                              {row.status === "in_stock"
                                ? "Update stock"
                                : "Restock"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* LOCAL CUSTOMER SEARCH TRENDS */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)] sm:p-6">
            <h3 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Local Customer Search Trends (Malviya Nagar)
            </h3>

            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {LOCAL_SEARCH_TRENDS.map((trend) => (
                <div key={trend.category}>
                  <p className="text-[13px] font-semibold text-[#1c2620]">
                    {trend.category}
                  </p>
                  <div className="mt-2 flex items-center gap-2.5">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#e6f2ea]">
                      <div
                        className="h-full rounded-full bg-[#19944c]"
                        style={{
                          width: `${Math.min(100, trend.percentage * 2)}%`,
                        }}
                      />
                    </div>
                    <span className="text-[13px] font-bold text-[#0d1410]">
                      {trend.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center gap-2.5 rounded-[12px] bg-[#f4f8f5] px-4 py-3 text-[13px] text-[#2c3c32]">
              <Lightbulb size={16} className="shrink-0 text-[#067134]" />
              <span>
                Demand for <strong>Toor Dal</strong> is up <strong>18%</strong>{" "}
                in your area this week.
              </span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (4 cols) */}
        <div className="space-y-6 lg:col-span-4">
          {/* RECENT CUSTOMER INQUIRIES */}
          <div
            id="inquiries"
            className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]"
          >
            <h3 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Recent Customer Inquiries ({pendingInquiries.length} pending)
            </h3>

            <div className="mt-4 divide-y divide-[#edf1ee]">
              {visibleInquiries.map((inq) => (
                <div key={inq.id} className="py-3.5 first:pt-0 last:pb-0">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[13.5px] font-semibold leading-snug text-[#0d1410]">
                        {inq.question}
                      </p>
                      <p className="mt-1 text-[11.5px] text-[#66736b]">
                        {inq.customerName} • {inq.distanceLabel} • {inq.timeAgo}
                      </p>
                    </div>

                    {inq.replied ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#e3f5e8] px-2.5 py-1 text-[11.5px] font-semibold text-[#067134]">
                        <Check size={12} />
                        Replied
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingId(replyingId === inq.id ? null : inq.id);
                          setReplyDraft("");
                        }}
                        className="shrink-0 rounded-lg bg-[#067134] px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:bg-[#055c2a]"
                      >
                        Reply
                      </button>
                    )}
                  </div>

                  {inq.replied && inq.replyText && (
                    <p className="mt-2 rounded-lg bg-[#f4f8f5] px-3 py-2 text-[12px] text-[#2c3c32]">
                      <span className="font-semibold text-[#067134]">You:</span>{" "}
                      {inq.replyText}
                    </p>
                  )}

                  {replyingId === inq.id && !inq.replied && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <input
                        type="text"
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSendReply(inq.id);
                        }}
                        placeholder="Type your reply..."
                        className="h-9 flex-1 rounded-lg border border-[#d6e0d9] px-3 text-[12.5px] text-[#101813] outline-none focus:border-[#067134]"
                      />
                      <button
                        type="button"
                        disabled={replyingBusyId === inq.id}
                        onClick={() => handleSendReply(inq.id)}
                        className="inline-flex h-9 items-center justify-center rounded-lg bg-[#067134] px-3 text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-60"
                        aria-label="Send reply"
                      >
                        <Send size={14} />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-[#edf1ee] pt-3.5">
              <button
                type="button"
                onClick={() => setShowAllInquiries((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#067134] hover:underline"
              >
                {showAllInquiries
                  ? "Show fewer inquiries"
                  : `View all inquiries (${totalInquiriesDisplay})`}
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* SMART STOCK RECOMMENDATIONS */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <h3 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Smart Stock Recommendations
            </h3>
            <p className="mt-1 text-[12.5px] text-[#5c6860]">
              High-demand items searched nearby that you don&apos;t list:
            </p>

            <div className="mt-4 divide-y divide-[#edf1ee]">
              {recommendations.map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="text-[13.5px] font-semibold text-[#0d1410]">
                      {rec.productName}
                    </p>
                    <p className="text-[12px] text-[#66736b]">
                      {rec.localSearches} local searches
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={rec.added}
                    onClick={() => handleAddRecommendation(rec)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition ${
                      rec.added
                        ? "border-[#cce7d4] bg-[#e9f6ec] text-[#067134]"
                        : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                    }`}
                  >
                    {rec.added ? (
                      <>
                        <Check size={13} />
                        Added
                      </>
                    ) : (
                      <>
                        <Plus size={13} />
                        Add to Inventory
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* QUICK ACTIONS */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <h3 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Quick Actions
            </h3>

            <div className="mt-3.5 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4de] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
              >
                <Printer size={14} />
                Print Price Board
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4de] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
              >
                <Download size={14} />
                Export Stock Sheet
              </button>

              <Link
                href="/shopkeeper/settings"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dce4de] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
              >
                <Clock size={14} />
                Manage Shop Timings
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* QUICK UPDATE STOCK MODAL */}
      {stockModalOpen && editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[420px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-[#0d1410]">
                Quick Update Stock
              </h3>
              <button
                type="button"
                onClick={() => setStockModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveStock} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="stock-product-select"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Select Product
                </label>
                <select
                  id="stock-product-select"
                  value={editingRowId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setEditingRowId(nextId);
                    const found = rows.find((r) => r.id === nextId);
                    setDraftStockQty(found?.stockUnits ?? 10);
                  }}
                  className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                >
                  {rows.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.productName} ({r.brand})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="stock-qty-input"
                  className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Updated Stock Quantity (units)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDraftStockQty((q) => Math.max(0, q - 1))}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-[10px] border border-[#dce4de] text-[#1c2620] hover:bg-[#f4f8f5]"
                  >
                    <Minus size={16} />
                  </button>
                  <input
                    id="stock-qty-input"
                    type="number"
                    min={0}
                    value={draftStockQty}
                    onChange={(e) =>
                      setDraftStockQty(Math.max(0, Number(e.target.value) || 0))
                    }
                    className="h-[42px] flex-1 rounded-[10px] border border-[#dce4de] px-3 text-center text-[15px] font-bold text-[#0d1410] outline-none focus:border-[#067134]"
                  />
                  <button
                    type="button"
                    onClick={() => setDraftStockQty((q) => q + 1)}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-[10px] border border-[#dce4de] text-[#1c2620] hover:bg-[#f4f8f5]"
                  >
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setStockModalOpen(false)}
                  className="rounded-[10px] border border-[#dce4de] px-4 py-2 text-[13.5px] font-semibold text-[#2c3830] hover:bg-[#f6faf7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingStock}
                  className="rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingStock ? "Saving..." : "Save Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}