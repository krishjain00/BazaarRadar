"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ListChecks,
  Minus,
  Pencil,
  Plus,
  X,
} from "lucide-react";

import { useShopkeeperWorkspace } from "@/components/shopkeeper/ShopkeeperShell";
import {
  buildUpsertFromRaw,
  mapCategoryToUi,
} from "@/features/shops/liveHelpers";
import {
  fetchShopCategories,
  fetchShopProducts,
  type Product,
  type ProductVariant,
} from "@/lib/api/catalogue";
import { ApiError } from "@/lib/api/client";
import {
  adjustStock,
  getShopInventory,
  upsertInventory,
  type InventoryResponse,
} from "@/lib/api/inventory";
import { isUuid } from "@/lib/api/location";
import {
  INITIAL_INVENTORY_ITEMS,
  INITIAL_STOCK_MOVEMENTS,
  INVENTORY_CATEGORIES,
  REASONS_BY_MODE,
} from "./mockData";
import type {
  AdjustmentMode,
  InventoryCategory,
  InventoryItem,
  InventoryStatus,
  StockMovement,
} from "./types";

type InventoryMap = Map<string, InventoryResponse>;

const ITEMS_PER_PAGE = 5;

function getItemStatus(item: InventoryItem): InventoryStatus {
  if (item.currentStock <= 0) return "out_of_stock";
  if (item.currentStock < item.minLevel) return "low_stock";
  return "in_stock";
}

function StatusPill({ status }: { status: InventoryStatus }) {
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
  return (
    <span className="inline-flex rounded-full bg-[#fde8e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#b42318]">
      Out of Stock
    </span>
  );
}

export default function InventoryClient() {
  const { searchQuery, activeShop, setListedProductsCount } =
    useShopkeeperWorkspace();
  const activeShopId = activeShop?.id;

  const [items, setItems] = useState<InventoryItem[]>(INITIAL_INVENTORY_ITEMS);
  const [movements, setMovements] = useState<StockMovement[]>(
    INITIAL_STOCK_MOVEMENTS,
  );

  // Filters & Pagination
  const [statusFilter, setStatusFilter] = useState<"all" | InventoryStatus>(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | InventoryCategory
  >("all");
  const [currentPage, setCurrentPage] = useState(1);

  // Right-side Quick Stock Adjustment panel state
  const [selectedId, setSelectedId] = useState<string>(
    INITIAL_INVENTORY_ITEMS[2].id,
  );
  const [mode, setMode] = useState<AdjustmentMode>("add");
  const [quantity, setQuantity] = useState<number>(10);
  const [reason, setReason] = useState<string>(REASONS_BY_MODE.add[0]);

  // Bulk Restock Modal & Toast
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkRestockQty, setBulkRestockQty] = useState<number>(10);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const rawInventoryRef = useRef<InventoryMap>(new Map());
  const [isUpdatingStock, setIsUpdatingStock] = useState(false);
  const [isBulkRestocking, setIsBulkRestocking] = useState(false);

  useEffect(() => {
    if (!activeShopId || !isUuid(activeShopId)) return;
    let cancelled = false;

    Promise.all([
      getShopInventory(activeShopId),
      fetchShopProducts(activeShopId, { includeInactive: true }).catch(
        () => [],
      ),
      fetchShopCategories(activeShopId, true).catch(() => []),
    ])
      .then(([inventoryList, catalogueProducts, categories]) => {
        if (cancelled || inventoryList.length === 0) return;

        const rawMap: InventoryMap = new Map();
        for (const inv of inventoryList) rawMap.set(inv.id, inv);
        rawInventoryRef.current = rawMap;

        const byVariant = new Map<
          string,
          { product: Product; variant: ProductVariant }
        >();
        for (const p of catalogueProducts) {
          for (const v of p.variants) {
            byVariant.set(v.id, { product: p, variant: v });
          }
        }
        const catById = new Map(categories.map((c) => [c.id, c]));

        const mapped: InventoryItem[] = inventoryList.map((inv) => {
          const match = byVariant.get(inv.variant_id);
          const prod = match?.product;
          const variant = match?.variant;
          const cat = prod?.category_id
            ? catById.get(prod.category_id)
            : undefined;
          const variantSuffix =
            variant &&
            variant.variant_label &&
            variant.variant_label !== "Standard"
              ? ` (${variant.variant_label})`
              : "";

          return {
            id: inv.id,
            sku: variant?.sku ?? inv.variant_id.slice(0, 8).toUpperCase(),
            name: prod
              ? `${prod.name}${variantSuffix}`
              : `Item ${inv.variant_id.slice(0, 6)}`,
            brand: prod?.brand ?? "Local Brand",
            category: mapCategoryToUi(
              prod?.category_name ?? cat?.name ?? undefined,
            ),
            currentStock: Math.max(
              0,
              Math.floor(Number(inv.stock_quantity ?? 0)),
            ),
            minLevel: Math.max(0, Math.floor(Number(inv.minimum_stock ?? 5))),
            sellingPrice: Math.round(Number(inv.selling_price ?? 0)),
            isLiveOnStorefront: inv.is_public,
          };
        });

        setItems(mapped);
        setSelectedId(mapped[0].id);
        setListedProductsCount(mapped.length);
      })
      .catch(() => {
        // Backend fail hone par sample inventory fallback active rahega
      });

    return () => {
      cancelled = true;
    };
  }, [activeShopId, setListedProductsCount]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  // Summary counts
  const counts = useMemo(() => {
    let inStock = 0;
    let lowStock = 0;
    let outOfStock = 0;
    let liveOnStorefront = 0;

    for (const item of items) {
      const status = getItemStatus(item);
      if (status === "in_stock") inStock += 1;
      else if (status === "low_stock") lowStock += 1;
      else outOfStock += 1;

      if (item.isLiveOnStorefront && item.currentStock > 0) {
        liveOnStorefront += 1;
      }
    }

    return {
      total: items.length,
      inStock,
      lowStock,
      outOfStock,
      liveOnStorefront,
    };
  }, [items]);

  // Filtered table items
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      const status = getItemStatus(item);
      if (statusFilter !== "all" && status !== statusFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (q) {
        const matches =
          item.name.toLowerCase().includes(q) ||
          item.brand.toLowerCase().includes(q) ||
          item.sku.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [items, statusFilter, categoryFilter, searchQuery]);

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
    items.find((item) => item.id === selectedId) ?? items[0];

  const handleModeChange = (nextMode: AdjustmentMode, item?: InventoryItem) => {
    const target = item ?? selectedItem;
    setMode(nextMode);
    setReason(REASONS_BY_MODE[nextMode][0]);
    if (!target) return;
    if (nextMode === "correct") {
      setQuantity(target.currentStock);
    } else if (nextMode === "remove") {
      setQuantity(Math.min(1, Math.max(0, target.currentStock)));
    } else {
      setQuantity(10);
    }
  };

  const handleRowQuickAction = (
    item: InventoryItem,
    nextMode: AdjustmentMode,
  ) => {
    setSelectedId(item.id);
    handleModeChange(nextMode, item);
  };

  const projectedStock = useMemo(() => {
    if (!selectedItem) return 0;
    const safeQty = Math.max(0, Math.floor(quantity));
    if (mode === "add") return selectedItem.currentStock + safeQty;
    if (mode === "remove") {
      return Math.max(0, selectedItem.currentStock - safeQty);
    }
    return safeQty;
  }, [selectedItem, mode, quantity]);

  const handleUpdateStock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    const safeQty = Math.max(0, Math.floor(quantity));
    if ((mode === "add" || mode === "remove") && safeQty === 0) {
      showToast("Enter a quantity greater than 0.");
      return;
    }

    let nextStock = projectedStock;
    let nextIsPublic = selectedItem.isLiveOnStorefront;

    if (activeShopId && isUuid(activeShopId) && isUuid(selectedItem.id)) {
      setIsUpdatingStock(true);
      try {
        let updated: InventoryResponse;
        if (mode === "add") {
          updated = await adjustStock(selectedItem.id, {
            event_type: "STOCK_ADDED",
            quantity: safeQty,
            source: "MANUAL_UI",
            note: reason,
          });
        } else if (mode === "remove") {
          updated = await adjustStock(selectedItem.id, {
            event_type: "STOCK_REMOVED",
            quantity: safeQty,
            source: "MANUAL_UI",
            note: reason,
          });
        } else {
          const raw = rawInventoryRef.current.get(selectedItem.id);
          if (!raw) throw new Error("Missing inventory metadata.");
          updated = await upsertInventory(
            buildUpsertFromRaw(raw, {
              stock_quantity: safeQty,
              note: reason,
            }),
          );
        }

        rawInventoryRef.current.set(updated.id, updated);
        nextStock = Math.max(
          0,
          Math.floor(Number(updated.stock_quantity ?? 0)),
        );
        nextIsPublic = updated.is_public;
      } catch (err) {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not update stock right now.",
        );
        return;
      } finally {
        setIsUpdatingStock(false);
      }
    } else {
      nextIsPublic = nextStock > 0;
    }

    setItems((prev) =>
      prev.map((item) =>
        item.id === selectedItem.id
          ? {
              ...item,
              currentStock: nextStock,
              isLiveOnStorefront: nextIsPublic,
            }
          : item,
      ),
    );

    const summaryLabel =
      mode === "add"
        ? `+${safeQty} units`
        : mode === "remove"
          ? `-${Math.min(safeQty, selectedItem.currentStock)} units`
          : `Set to ${nextStock} units`;

    const newMovement: StockMovement = {
      id: `mov-${Date.now()}`,
      productId: selectedItem.id,
      productName: selectedItem.name,
      mode,
      summaryLabel,
      reason,
      timeAgo: "Just now",
    };

    setMovements((prev) => [newMovement, ...prev].slice(0, 6));
    showToast(`${selectedItem.name} updated to ${nextStock} units.`);
  };

  const lowAndOutItems = useMemo(
    () =>
      items.filter((item) => {
        const st = getItemStatus(item);
        return st === "low_stock" || st === "out_of_stock";
      }),
    [items],
  );

  const handleBulkRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    const addAmount = Math.max(1, Math.floor(bulkRestockQty));
    if (lowAndOutItems.length === 0) {
      setBulkModalOpen(false);
      return;
    }

    const updatedById = new Map<string, number>();
    let failedCount = 0;

    const liveTargets =
      activeShopId && isUuid(activeShopId)
        ? lowAndOutItems.filter((item) => isUuid(item.id))
        : [];
    const hasLiveTargets = liveTargets.length > 0;

    if (hasLiveTargets) {
      setIsBulkRestocking(true);
      try {
        const settled = await Promise.allSettled(
          liveTargets.map(async (item) => {
            const updated = await adjustStock(item.id, {
              event_type: "STOCK_ADDED",
              quantity: addAmount,
              source: "BULK_RESTOCK",
              note: "Bulk restock",
            });
            rawInventoryRef.current.set(updated.id, updated);
            return {
              id: item.id,
              stock: Math.max(
                0,
                Math.floor(Number(updated.stock_quantity ?? 0)),
              ),
            };
          }),
        );

        for (const res of settled) {
          if (res.status === "fulfilled") {
            updatedById.set(res.value.id, res.value.stock);
          } else {
            failedCount += 1;
          }
        }
      } finally {
        setIsBulkRestocking(false);
      }
    }

    const affectedIds = new Set(
      hasLiveTargets
        ? Array.from(updatedById.keys())
        : lowAndOutItems.map((i) => i.id),
    );

    if (affectedIds.size > 0) {
      setItems((prev) =>
        prev.map((item) => {
          if (!affectedIds.has(item.id)) return item;
          const nextQty =
            updatedById.get(item.id) ?? item.currentStock + addAmount;
          return {
            ...item,
            currentStock: nextQty,
            isLiveOnStorefront: isUuid(item.id)
              ? item.isLiveOnStorefront
              : true,
          };
        }),
      );

      const batchMovements: StockMovement[] = lowAndOutItems
        .filter((i) => affectedIds.has(i.id))
        .slice(0, 3)
        .map((item, idx) => ({
          id: `mov-bulk-${Date.now()}-${idx}`,
          productId: item.id,
          productName: item.name,
          mode: "add",
          summaryLabel: `+${addAmount} units`,
          reason: "Bulk restock",
          timeAgo: "Just now",
        }));

      setMovements((prev) => [...batchMovements, ...prev].slice(0, 6));
    }

    setBulkModalOpen(false);
    showToast(
      failedCount > 0
        ? `Restocked ${affectedIds.size} items (${failedCount} failed).`
        : `Restocked ${affectedIds.size} low/out-of-stock items (+${addAmount} units each).`,
    );
  };

  const handleExportCsv = () => {
    const header =
      "SKU,Product,Brand,Category,Current Stock,Min Level,Status,Selling Price (INR)\n";
    const rows = filteredItems
      .map(
        (item) =>
          `"${item.sku}","${item.name}","${item.brand}","${item.category}",${item.currentStock},${item.minLevel},"${getItemStatus(item)}",${item.sellingPrice}`,
      )
      .join("\n");

    const blob = new Blob([header + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeShop?.id ?? "krishna-kirana"}-inventory.csv`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Inventory exported as CSV.");
  };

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
        {/* Total Listed SKUs */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <ListChecks size={16} className="text-[#067134]" />
            <span>Total Listed SKUs</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {counts.total} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            {counts.liveOnStorefront} live on storefront
          </p>
        </div>

        {/* In Stock */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <CheckCircle2 size={16} className="text-[#067134]" />
              <span>In Stock</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              + Healthy levels
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {counts.inStock} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            {counts.inStock} products fully stocked
          </p>
        </div>

        {/* Low Stock Alerts */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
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
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {counts.lowStock} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Below min threshold
          </p>
        </div>

        {/* Out of Stock */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <Ban size={16} className="text-[#c4322b]" />
              <span>Out of Stock</span>
            </div>
            <span className="rounded-md bg-[#fde8e8] px-2 py-0.5 text-[11px] font-semibold text-[#b42318]">
              Urgent
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {counts.outOfStock} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">Restock needed</p>
        </div>
      </section>

      {/* FILTER & ACTION TOOLBAR */}
      <section className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e6ede8] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "all" as const, label: `All (${counts.total})` },
            { key: "in_stock" as const, label: `In Stock (${counts.inStock})` },
            {
              key: "low_stock" as const,
              label: `Low Stock (${counts.lowStock})`,
            },
            {
              key: "out_of_stock" as const,
              label: `Out of Stock (${counts.outOfStock})`,
            },
          ].map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.key);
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
                setCategoryFilter(e.target.value as "all" | InventoryCategory);
                setCurrentPage(1);
              }}
              aria-label="Filter by category"
              className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-3.5 pr-8 text-[13px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
            >
              <option value="all">Category: All</option>
              {INVENTORY_CATEGORIES.map((cat) => (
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
            Export Stock CSV
          </button>

          <button
            type="button"
            onClick={() => setBulkModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#067134] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#055c2a]"
          >
            <Plus size={15} strokeWidth={2.4} />
            Bulk Restock
          </button>
        </div>
      </section>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* LEFT TABLE CARD (8 cols) */}
        <div className="flex flex-col overflow-hidden rounded-[18px] border border-[#e6ede8] bg-white shadow-[0_2px_12px_rgba(12,62,32,0.03)] lg:col-span-8">
          <div className="px-5 pb-4 pt-5 sm:px-6">
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Store Inventory &amp; Quick Updates
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5c6860]">
              Manage stock levels, thresholds, and quick corrections
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[660px] text-left text-[13.5px]">
              <thead>
                <tr className="border-y border-[#edf1ee] bg-[#f8fbf9] text-[12px] font-semibold text-[#556259]">
                  <th className="px-5 py-3 sm:px-6">Product</th>
                  <th className="px-4 py-3">Current Stock</th>
                  <th className="px-4 py-3">Min Level</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right sm:px-6">Quick Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#edf1ee]">
                {paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center text-[13.5px] text-[#5c6860]"
                    >
                      No inventory items match the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => {
                    const status = getItemStatus(item);
                    const isSelected = selectedItem?.id === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => {
                          setSelectedId(item.id);
                          if (mode === "correct") {
                            setQuantity(item.currentStock);
                          }
                        }}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? "bg-[#eef8f1] shadow-[inset_3px_0_0_0_#067134]"
                            : "hover:bg-[#fafcfa]"
                        }`}
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="font-semibold text-[#0d1410]">
                            {item.name}
                          </p>
                          <p className="text-[12px] text-[#66736b]">
                            {item.brand}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 font-medium text-[#1c2620]">
                          {item.currentStock} units
                        </td>

                        <td className="px-4 py-3.5 text-[#556259]">
                          Min: {item.minLevel}
                        </td>

                        <td className="px-4 py-3.5">
                          <StatusPill status={status} />
                        </td>

                        <td
                          className="px-5 py-3.5 text-right sm:px-6"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleRowQuickAction(item, "add")}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                                isSelected && mode === "add"
                                  ? "border-[#067134] bg-[#067134] text-white"
                                  : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                              }`}
                            >
                              <Plus size={12} />
                              Add
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleRowQuickAction(item, "remove")
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                                isSelected && mode === "remove"
                                  ? "border-[#067134] bg-[#067134] text-white"
                                  : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                              }`}
                            >
                              <Minus size={12} />
                              Remove
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleRowQuickAction(item, "correct")
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                                isSelected && mode === "correct"
                                  ? "border-[#067134] bg-[#067134] text-white"
                                  : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                              }`}
                            >
                              <Pencil size={11} />
                              Correct
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Table Pagination Footer */}
          <div className="mt-auto flex items-center justify-between border-t border-[#edf1ee] px-5 py-3.5 text-[12.5px] text-[#556259] sm:px-6">
            <span>
              {filteredItems.length === 0
                ? "Showing 0 products"
                : `Showing ${startIdx + 1}–${Math.min(
                    startIdx + ITEMS_PER_PAGE,
                    filteredItems.length,
                  )} of ${filteredItems.length} products`}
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

        {/* RIGHT SIDEBAR PANELS (4 cols) */}
        <div className="space-y-5 lg:col-span-4">
          {/* QUICK STOCK ADJUSTMENT */}
          {selectedItem && (
            <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
              <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Quick Stock Adjustment
              </h2>

              <div className="mt-3">
                <p className="text-[14.5px] font-bold text-[#0d1410]">
                  {selectedItem.name}
                </p>
                <p className="text-[12.5px] text-[#5c6860]">
                  (Current: {selectedItem.currentStock} units)
                </p>
              </div>

              <form onSubmit={handleUpdateStock} className="mt-4 space-y-4">
                {/* 3-Way Mode Segmented Control */}
                <div
                  role="tablist"
                  aria-label="Adjustment mode"
                  className="grid grid-cols-3 rounded-[10px] border border-[#dce4de] bg-[#fafcfa] p-1"
                >
                  {(
                    [
                      { key: "add", label: "Add" },
                      { key: "remove", label: "Remove" },
                      { key: "correct", label: "Correct" },
                    ] as const
                  ).map((tab) => {
                    const active = mode === tab.key;
                    return (
                      <button
                        key={tab.key}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleModeChange(tab.key)}
                        className={`rounded-[8px] py-2 text-[13px] font-semibold transition ${
                          active
                            ? "bg-[#067134] text-white shadow-xs"
                            : "text-[#2c3830] hover:text-[#067134]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Quantity Stepper */}
                <div>
                  <label
                    htmlFor="adjustment-qty"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    {mode === "correct" ? "Set Exact Quantity" : "Quantity"}
                  </label>
                  <div className="inline-flex items-center overflow-hidden rounded-[10px] border border-[#dce4de] bg-white">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(0, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-[40px] w-[40px] items-center justify-center text-[#2c3830] transition hover:bg-[#f4f8f5]"
                    >
                      <Minus size={15} />
                    </button>
                    <input
                      id="adjustment-qty"
                      type="number"
                      min={0}
                      value={quantity}
                      onChange={(e) =>
                        setQuantity(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-[40px] w-[72px] border-x border-[#e6ece8] text-center text-[14.5px] font-bold text-[#0d1410] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      aria-label="Increase quantity"
                      className="flex h-[40px] w-[40px] items-center justify-center text-[#2c3830] transition hover:bg-[#f4f8f5]"
                    >
                      <Plus size={15} />
                    </button>
                  </div>

                  <p className="mt-1.5 text-[12px] text-[#556259]">
                    Resulting stock:{" "}
                    <span className="font-bold text-[#067134]">
                      {projectedStock} units
                    </span>
                  </p>
                </div>

                {/* Reason Select */}
                <div>
                  <label
                    htmlFor="adjustment-reason"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Reason
                  </label>
                  <div className="relative">
                    <select
                      id="adjustment-reason"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="h-[42px] w-full cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white pl-3.5 pr-9 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                    >
                      {REASONS_BY_MODE[mode].map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      size={15}
                      className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#556259]"
                    />
                  </div>
                </div>

                {/* Submit CTA */}
                <button
                  type="submit"
                  disabled={isUpdatingStock}
                  className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#067134] text-[14px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isUpdatingStock ? "Updating..." : "Update Stock"}
                  <ArrowRight size={15} strokeWidth={2.3} />
                </button>
              </form>
            </div>
          )}

          {/* RECENT STOCK MOVEMENTS */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Recent Stock Movements
            </h2>

            <div className="mt-4 space-y-4">
              {movements.map((mov) => {
                const dotColor =
                  mov.mode === "add"
                    ? "bg-[#19944c]"
                    : mov.mode === "remove"
                      ? "bg-[#e08b1b]"
                      : "bg-[#8d9991]";

                return (
                  <div key={mov.id} className="flex items-start gap-3">
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`}
                    />
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[#0d1410]">
                        {mov.summaryLabel} · {mov.productName}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#66736b]">
                        {mov.reason} • {mov.timeAgo}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* BULK RESTOCK MODAL */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[440px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-[#0d1410]">
                Bulk Restock Low &amp; Empty Items
              </h3>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                aria-label="Close bulk restock modal"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            {lowAndOutItems.length === 0 ? (
              <div className="mt-4 rounded-xl bg-[#eef8f1] p-4 text-[13.5px] text-[#067134]">
                All products are currently above their minimum stock threshold.
              </div>
            ) : (
              <form onSubmit={handleBulkRestock} className="mt-4 space-y-4">
                <p className="text-[13px] text-[#556259]">
                  This will add stock to{" "}
                  <strong className="text-[#0d1410]">
                    {lowAndOutItems.length} items
                  </strong>{" "}
                  currently marked Low Stock or Out of Stock:
                </p>

                <ul className="max-h-36 space-y-1.5 overflow-y-auto rounded-xl border border-[#edf1ee] bg-[#fafcfa] p-3 text-[12.5px] text-[#28342d]">
                  {lowAndOutItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between"
                    >
                      <span className="truncate font-medium">{item.name}</span>
                      <span className="shrink-0 text-[#66736b]">
                        {item.currentStock} →{" "}
                        <strong className="text-[#067134]">
                          {item.currentStock + Math.max(1, bulkRestockQty)}
                        </strong>
                      </span>
                    </li>
                  ))}
                </ul>

                <div>
                  <label
                    htmlFor="bulk-qty-input"
                    className="mb-1.5 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Units to add per item
                  </label>
                  <input
                    id="bulk-qty-input"
                    type="number"
                    min={1}
                    value={bulkRestockQty}
                    onChange={(e) =>
                      setBulkRestockQty(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134]"
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setBulkModalOpen(false)}
                    className="rounded-[10px] border border-[#dce4de] px-4 py-2 text-[13.5px] font-semibold text-[#2c3830] hover:bg-[#f6faf7]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isBulkRestocking}
                    className="rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isBulkRestocking ? "Restocking..." : "Apply Bulk Restock"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}