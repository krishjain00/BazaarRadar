"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  IndianRupee,
  Pencil,
  Percent,
  Plus,
  Search,
  Share2,
  X,
} from "lucide-react";

import { useShopkeeperWorkspace } from "@/components/shopkeeper/ShopkeeperShell";
import {
  buildUpsertFromRaw,
  inferBaseUnit,
  mapCategoryToUi,
} from "@/features/shops/liveHelpers";
import {
  addShopProductListing,
  createCatalogueProduct,
  getCatalogueProducts,
  getCategories,
  type CategoryResponse,
  type ProductResponse,
} from "@/lib/api/catalogue";
import { ApiError } from "@/lib/api/client";
import {
  getShopInventory,
  upsertInventory,
  type InventoryResponse,
} from "@/lib/api/inventory";
import { isUuid } from "@/lib/api/location";
import {
  INITIAL_SHARED_CATALOGUE,
  INITIAL_STORE_PRODUCTS,
  PRODUCT_CATEGORIES,
} from "./mockData";
import type {
  PriceFilterTab,
  ProductCategory,
  SharedCatalogueItem,
  StoreProductItem,
} from "./types";

type InventoryMap = Map<string, InventoryResponse>;
type ProductMap = Map<string, ProductResponse>;

const ITEMS_PER_PAGE = 5;

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[22px] w-[40px] shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        checked ? "bg-[#067134]" : "bg-[#c8d0cb]"
      }`}
    >
      <span
        className={`inline-block h-[16px] w-[16px] transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? "translate-x-[21px]" : "translate-x-[3px]"
        }`}
      />
    </button>
  );
}

function getPricePositionBadge(item: StoreProductItem) {
  const diff = item.sellingPrice - item.localAvgPrice;

  if (diff > 0) {
    return (
      <span className="mt-1 inline-flex rounded-full bg-[#fef3d6] px-2 py-0.5 text-[11px] font-semibold text-[#9a6310]">
        +₹{diff} above avg
      </span>
    );
  }

  if (diff <= -1 && item.sellingPrice <= item.localAvgPrice) {
    const isBest =
      diff === -1 || item.sellingPrice <= Math.round(item.localAvgPrice * 0.96);
    return (
      <span className="mt-1 inline-flex rounded-full bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
        {isBest ? "Best price" : "Competitive"}
      </span>
    );
  }

  return (
    <span className="mt-1 inline-flex rounded-full bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
      Competitive
    </span>
  );
}

export default function ProductsPricingClient() {
  const searchParams = useSearchParams();
  const { searchQuery, setListedProductsCount, activeShop } =
    useShopkeeperWorkspace();
  const activeShopId = activeShop?.id;

  const [products, setProducts] = useState<StoreProductItem[]>(
    INITIAL_STORE_PRODUCTS,
  );
  const [addedCatalogueIds, setAddedCatalogueIds] = useState<string[]>([]);

  // Filters & Pagination
  const [activeTab, setActiveTab] = useState<PriceFilterTab>("all");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | ProductCategory
  >("all");
  const [currentPage, setCurrentPage] = useState(1);

  // Selected product & Right-side Editor Drafts
  const initialSelected = INITIAL_STORE_PRODUCTS[2];
  const [selectedId, setSelectedId] = useState<string>(initialSelected.id);
  const [draftSellingPrice, setDraftSellingPrice] = useState<number>(
    initialSelected.sellingPrice,
  );
  const [draftMrp, setDraftMrp] = useState<number>(initialSelected.mrp);
  const [draftCostPrice, setDraftCostPrice] = useState<number>(
    initialSelected.costPrice,
  );
  const [draftVisible, setDraftVisible] = useState<boolean>(
    initialSelected.visibleOnStorefront,
  );
  const [draftShowPrice, setDraftShowPrice] = useState<boolean>(
    initialSelected.showPricePublicly,
  );

  // Modals & Toast
  const [addModalOpen, setAddModalOpen] = useState(
    searchParams.get("action") === "new",
  );
  const [catalogueModalOpen, setCatalogueModalOpen] = useState(false);
  const [catalogueSearch, setCatalogueSearch] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Add Product Form State
  const [newName, setNewName] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newCategory, setNewCategory] =
    useState<ProductCategory>("Staples & Grains");
  const [newSellingPrice, setNewSellingPrice] = useState("");
  const [newMrp, setNewMrp] = useState("");
  const [newCostPrice, setNewCostPrice] = useState("");
  const [newVisible, setNewVisible] = useState(true);
  const [newFormError, setNewFormError] = useState<string | null>(null);

  const rawInventoryRef = useRef<InventoryMap>(new Map());
  const backendProductsRef = useRef<ProductMap>(new Map());
  const [backendCategories, setBackendCategories] = useState<
    CategoryResponse[]
  >([]);
  const [sharedCatalogue, setSharedCatalogue] = useState<SharedCatalogueItem[]>(
    INITIAL_SHARED_CATALOGUE,
  );
  const [isSavingPrice, setIsSavingPrice] = useState(false);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);
  const [addingCatalogueId, setAddingCatalogueId] = useState<string | null>(
    null,
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const selectProductForEdit = useCallback((item: StoreProductItem) => {
    setSelectedId(item.id);
    setDraftSellingPrice(item.sellingPrice);
    setDraftMrp(item.mrp);
    setDraftCostPrice(item.costPrice);
    setDraftVisible(item.visibleOnStorefront);
    setDraftShowPrice(item.showPricePublicly);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const hasShop = Boolean(activeShopId && isUuid(activeShopId));

    Promise.all([
      getCategories().catch(() => null),
      getCatalogueProducts().catch(() => null),
      hasShop
        ? getShopInventory(activeShopId!).catch(() => null)
        : Promise.resolve(null),
    ]).then(([categories, catalogueProducts, inventoryList]) => {
      if (cancelled) return;

      const catList = categories ?? [];
      if (categories) setBackendCategories(catList);
      const catById = new Map(catList.map((c) => [c.id, c]));

      if (catalogueProducts && catalogueProducts.length > 0) {
        const prodMap: ProductMap = new Map();
        for (const p of catalogueProducts) prodMap.set(p.id, p);
        backendProductsRef.current = prodMap;

        setSharedCatalogue(
          catalogueProducts.map((p) => ({
            id: p.id,
            name: p.name,
            brand: p.brand ?? "Local Brand",
            category: mapCategoryToUi(catById.get(p.category_id)?.name),
            mrp: 100,
            localAvgPrice: 95,
            estimatedCost: 80,
            localSearches: 0,
          })),
        );
      }

      if (inventoryList && inventoryList.length > 0) {
        const rawMap: InventoryMap = new Map();
        for (const inv of inventoryList) rawMap.set(inv.id, inv);
        rawInventoryRef.current = rawMap;

        const byVariant = new Map(
          (catalogueProducts ?? [])
            .filter((p) => p.default_variant?.id)
            .map((p) => [p.default_variant!.id, p]),
        );

        const existingProdIds: string[] = [];
        const mapped: StoreProductItem[] = inventoryList.map((inv) => {
          const prod = byVariant.get(inv.variant_id);
          if (prod) existingProdIds.push(prod.id);
          const selling = Math.round(Number(inv.selling_price ?? 0));
          const cost = Math.round(
            Number(inv.purchase_price ?? Math.round(selling * 0.82)),
          );
          return {
            id: inv.id,
            sku:
              prod?.default_variant?.sku ??
              inv.variant_id.slice(0, 8).toUpperCase(),
            name: prod?.name ?? `Item ${inv.variant_id.slice(0, 6)}`,
            brand: prod?.brand ?? "Local Brand",
            category: mapCategoryToUi(
              prod ? catById.get(prod.category_id)?.name : undefined,
            ),
            sellingPrice: selling,
            mrp: Math.max(selling, Math.ceil((selling * 1.1) / 5) * 5),
            costPrice: cost,
            localAvgPrice: selling,
            visibleOnStorefront: inv.is_public,
            showPricePublicly: inv.price_is_public,
          };
        });

        setProducts(mapped);
        setAddedCatalogueIds(existingProdIds);
        selectProductForEdit(mapped[0]);
        setListedProductsCount(mapped.length);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeShopId, selectProductForEdit, setListedProductsCount]);

  const selectedProduct =
    products.find((p) => p.id === selectedId) ?? products[0];

  // KPI Metrics
  const stats = useMemo(() => {
    const total = products.length;
    const visible = products.filter((p) => p.visibleOnStorefront).length;
    const hidden = total - visible;
    const aboveMarket = products.filter(
      (p) => p.sellingPrice > p.localAvgPrice,
    ).length;
    const competitiveCount = total - aboveMarket;
    const competitivenessPct =
      total > 0 ? Math.round((competitiveCount / total) * 100) : 0;

    const avgMarginPct =
      total > 0
        ? products.reduce((sum, p) => {
            if (p.sellingPrice <= 0) return sum;
            return sum + ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100;
          }, 0) / total
        : 0;

    return {
      total,
      visible,
      hidden,
      aboveMarket,
      competitivenessPct,
      avgMarginPct: avgMarginPct.toFixed(1),
    };
  }, [products]);

  // Filtered Table Items
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return products.filter((item) => {
      if (activeTab === "visible" && !item.visibleOnStorefront) return false;
      if (activeTab === "hidden" && item.visibleOnStorefront) return false;
      if (
        activeTab === "above_market" &&
        item.sellingPrice <= item.localAvgPrice
      ) {
        return false;
      }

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
  }, [products, activeTab, categoryFilter, searchQuery]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredProducts.length / ITEMS_PER_PAGE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedProducts = filteredProducts.slice(
    startIdx,
    startIdx + ITEMS_PER_PAGE,
  );

  // Live Margin Calculation in Editor
  const draftMarginAmount = draftSellingPrice - draftCostPrice;
  const draftMarginPct =
    draftSellingPrice > 0
      ? ((draftMarginAmount / draftSellingPrice) * 100).toFixed(1)
      : "0.0";

  const handleToggleRowVisibility = async (item: StoreProductItem) => {
    const nextVisible = !item.visibleOnStorefront;

    if (activeShopId && isUuid(activeShopId) && isUuid(item.id)) {
      const raw = rawInventoryRef.current.get(item.id);
      if (raw) {
        try {
          const updated = await upsertInventory(
            buildUpsertFromRaw(raw, { is_public: nextVisible }),
          );
          rawInventoryRef.current.set(updated.id, updated);
        } catch (err) {
          showToast(
            err instanceof ApiError
              ? err.message
              : "Could not update visibility.",
          );
          return;
        }
      }
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === item.id ? { ...p, visibleOnStorefront: nextVisible } : p,
      ),
    );
    if (selectedProduct?.id === item.id) {
      setDraftVisible(nextVisible);
    }
    showToast(
      `${item.name} is now ${nextVisible ? "visible" : "hidden"} on storefront.`,
    );
  };

  const handleSaveEditorChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const cleanSelling = Math.max(1, Math.round(draftSellingPrice));
    const cleanMrp = Math.max(cleanSelling, Math.round(draftMrp));
    const cleanCost = Math.max(0, Math.round(draftCostPrice));

    if (activeShopId && isUuid(activeShopId) && isUuid(selectedProduct.id)) {
      const raw = rawInventoryRef.current.get(selectedProduct.id);
      if (raw) {
        setIsSavingPrice(true);
        try {
          const updated = await upsertInventory(
            buildUpsertFromRaw(raw, {
              selling_price: cleanSelling,
              purchase_price: cleanCost,
              is_public: draftVisible,
              price_is_public: draftShowPrice,
            }),
          );
          rawInventoryRef.current.set(updated.id, updated);
        } catch (err) {
          showToast(
            err instanceof ApiError
              ? err.message
              : "Could not save pricing changes.",
          );
          return;
        } finally {
          setIsSavingPrice(false);
        }
      }
    }

    setProducts((prev) =>
      prev.map((p) =>
        p.id === selectedProduct.id
          ? {
              ...p,
              sellingPrice: cleanSelling,
              mrp: cleanMrp,
              costPrice: cleanCost,
              visibleOnStorefront: draftVisible,
              showPricePublicly: draftShowPrice,
            }
          : p,
      ),
    );

    setDraftSellingPrice(cleanSelling);
    setDraftMrp(cleanMrp);
    setDraftCostPrice(cleanCost);
    showToast(`Saved pricing updates for ${selectedProduct.name}.`);
  };

  const handleAddFromSharedCatalogue = async (catItem: SharedCatalogueItem) => {
    if (addedCatalogueIds.includes(catItem.id)) return;

    let itemId = catItem.id;
    let itemSku = `BR-CAT-${products.length + 1}`;

    if (activeShopId && isUuid(activeShopId) && isUuid(catItem.id)) {
      const prod = backendProductsRef.current.get(catItem.id);
      const variantId = prod?.default_variant?.id;
      if (!variantId) {
        showToast("This catalogue item does not have a default variant.");
        return;
      }

      setAddingCatalogueId(catItem.id);
      try {
        try {
          await addShopProductListing(activeShopId, {
            variant_id: variantId,
            is_public: true,
          });
        } catch (err) {
          if (!(err instanceof ApiError && err.status === 409)) throw err;
        }

        const inv = await upsertInventory({
          shop_id: activeShopId,
          variant_id: variantId,
          stock_quantity: 10,
          selling_price: Math.max(1, catItem.localAvgPrice),
          purchase_price: catItem.estimatedCost,
          minimum_stock: 5,
          is_public: true,
          price_is_public: true,
          stock_status_is_public: true,
        });

        rawInventoryRef.current.set(inv.id, inv);
        itemId = inv.id;
        itemSku =
          prod?.default_variant?.sku ?? variantId.slice(0, 8).toUpperCase();
      } catch (err) {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not add item from shared catalogue.",
        );
        return;
      } finally {
        setAddingCatalogueId(null);
      }
    }

    const newItem: StoreProductItem = {
      id: itemId,
      sku: itemSku,
      name: catItem.name,
      brand: catItem.brand,
      category: catItem.category,
      sellingPrice: catItem.localAvgPrice,
      mrp: catItem.mrp,
      costPrice: catItem.estimatedCost,
      localAvgPrice: catItem.localAvgPrice,
      visibleOnStorefront: true,
      showPricePublicly: true,
    };

    setProducts((prev) => [newItem, ...prev]);
    setAddedCatalogueIds((prev) => [...prev, catItem.id]);
    setListedProductsCount((c) => c + 1);
    selectProductForEdit(newItem);
    setCurrentPage(1);
    showToast(`${catItem.name} added to your store catalog.`);
  };

  const handleCreateCustomProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewFormError(null);

    const trimmedName = newName.trim();
    const trimmedBrand = newBrand.trim() || "Local Brand";
    const selling = Number(newSellingPrice);
    const mrp = Number(newMrp) || selling;
    const cost = Number(newCostPrice) || Math.round(selling * 0.82);

    if (!trimmedName || !selling || selling <= 0) {
      setNewFormError("Please enter a valid product name and selling price.");
      return;
    }

    let createdId = `prod-${Date.now()}`;
    let createdSku = `BR-NEW-${products.length + 1}`;

    if (activeShopId && isUuid(activeShopId)) {
      const matchedCat =
        backendCategories.find(
          (c) => mapCategoryToUi(c.name) === newCategory,
        ) ?? backendCategories[0];

      if (!matchedCat) {
        setNewFormError(
          "No categories exist on the backend yet. Add one from the Admin Console first.",
        );
        return;
      }

      setIsCreatingProduct(true);
      try {
        const baseUnit = inferBaseUnit(trimmedName);
        const createdProd = await createCatalogueProduct({
          category_id: matchedCat.id,
          name: trimmedName,
          brand: trimmedBrand,
          base_unit: baseUnit,
          variant_name: baseUnit,
        });

        const variantId = createdProd.default_variant?.id;
        if (variantId) {
          await addShopProductListing(activeShopId, {
            variant_id: variantId,
            is_public: newVisible,
          });
          const inv = await upsertInventory({
            shop_id: activeShopId,
            variant_id: variantId,
            stock_quantity: 10,
            selling_price: Math.round(selling),
            purchase_price: Math.max(0, Math.round(cost)),
            minimum_stock: 5,
            is_public: newVisible,
            price_is_public: true,
            stock_status_is_public: true,
          });
          rawInventoryRef.current.set(inv.id, inv);
          createdId = inv.id;
          createdSku =
            createdProd.default_variant?.sku ??
            variantId.slice(0, 8).toUpperCase();
        }

        backendProductsRef.current.set(createdProd.id, createdProd);
        setSharedCatalogue((prev) => [
          {
            id: createdProd.id,
            name: trimmedName,
            brand: trimmedBrand,
            category: newCategory,
            mrp: Math.max(Math.round(selling), Math.round(mrp)),
            localAvgPrice: Math.round(selling),
            estimatedCost: Math.max(0, Math.round(cost)),
            localSearches: 0,
          },
          ...prev,
        ]);
        setAddedCatalogueIds((prev) => [...prev, createdProd.id]);
      } catch (err) {
        setNewFormError(
          err instanceof ApiError
            ? err.message
            : "Could not create product right now.",
        );
        return;
      } finally {
        setIsCreatingProduct(false);
      }
    }

    const created: StoreProductItem = {
      id: createdId,
      sku: createdSku,
      name: trimmedName,
      brand: trimmedBrand,
      category: newCategory,
      sellingPrice: Math.round(selling),
      mrp: Math.max(Math.round(selling), Math.round(mrp)),
      costPrice: Math.max(0, Math.round(cost)),
      localAvgPrice: Math.round(selling),
      visibleOnStorefront: newVisible,
      showPricePublicly: true,
    };

    setProducts((prev) => [created, ...prev]);
    setListedProductsCount((c) => c + 1);
    selectProductForEdit(created);
    setCurrentPage(1);
    setAddModalOpen(false);

    setNewName("");
    setNewBrand("");
    setNewSellingPrice("");
    setNewMrp("");
    setNewCostPrice("");
    setNewVisible(true);
    showToast(`${created.name} added to your store.`);
  };

  const filteredCatalogueItems = useMemo(() => {
    const q = catalogueSearch.trim().toLowerCase();
    if (!q) return sharedCatalogue;
    return sharedCatalogue.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q),
    );
  }, [catalogueSearch, sharedCatalogue]);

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
        {/* Card 1: Active Listings */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <ClipboardList size={16} className="text-[#067134]" />
            <span>Active Listings</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {stats.total} products
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            {stats.visible} visible on storefront
          </p>
        </div>

        {/* Card 2: Average Margin */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <Percent size={15} className="text-[#067134]" />
              <span>Average Margin</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              +2.1% healthy
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {stats.avgMarginPct}%
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Across listed catalog
          </p>
        </div>

        {/* Card 3: Price Competitiveness */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <IndianRupee size={15} className="text-[#067134]" />
            <span>Price Competitiveness</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {stats.competitivenessPct}% matched
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Competitive vs nearby shops
          </p>
        </div>

        {/* Card 4: Price Review Needed */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <AlertCircle size={16} className="text-[#c88a12]" />
              <span>Price Review Needed</span>
            </div>
            <span className="rounded-md bg-[#fef3d6] px-2 py-0.5 text-[11px] font-semibold text-[#9a6310]">
              Review
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {stats.aboveMarket} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Above local average
          </p>
        </div>
      </section>

      {/* FILTER & CATALOGUE TOOLBAR */}
      <section className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e6ede8] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "all" as const, label: `All (${stats.total})` },
            { key: "visible" as const, label: `Visible (${stats.visible})` },
            { key: "hidden" as const, label: `Hidden (${stats.hidden})` },
            {
              key: "above_market" as const,
              label: `Above Market (${stats.aboveMarket})`,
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
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value as "all" | ProductCategory);
                setCurrentPage(1);
              }}
              aria-label="Filter by category"
              className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-3.5 pr-8 text-[13px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
            >
              <option value="all">Category: All</option>
              {PRODUCT_CATEGORIES.map((cat) => (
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
            onClick={() => setCatalogueModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#dce4de] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
          >
            <Share2 size={14} />
            Shared Catalogue
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-[#067134] px-4 py-2 text-[13px] font-semibold text-white transition hover:bg-[#055c2a]"
          >
            <Plus size={15} strokeWidth={2.4} />
            Add Product
          </button>
        </div>
      </section>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* LEFT TABLE CARD (8 cols) */}
        <div className="flex flex-col overflow-hidden rounded-[18px] border border-[#e6ede8] bg-white shadow-[0_2px_12px_rgba(12,62,32,0.03)] lg:col-span-8">
          <div className="px-5 pb-4 pt-5 sm:px-6">
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Store Products &amp; Pricing
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5c6860]">
              Manage selling prices, MRP, margins, and storefront visibility
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-[13.5px]">
              <thead>
                <tr className="border-y border-[#edf1ee] bg-[#f8fbf9] text-[12px] font-semibold text-[#556259]">
                  <th className="px-5 py-3 sm:px-6">Product</th>
                  <th className="px-4 py-3">Selling Price</th>
                  <th className="px-4 py-3">Local Avg</th>
                  <th className="px-4 py-3">Visibility</th>
                  <th className="px-5 py-3 text-right sm:px-6">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#edf1ee]">
                {paginatedProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center text-[13.5px] text-[#5c6860]"
                    >
                      No products match the selected filters.
                    </td>
                  </tr>
                ) : (
                  paginatedProducts.map((item) => {
                    const isSelected = selectedProduct?.id === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => selectProductForEdit(item)}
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

                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#0d1410]">
                            ₹{item.sellingPrice}
                          </p>
                          <p className="text-[11.5px] text-[#6d7a72] line-through">
                            MRP ₹{item.mrp}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-[13px] font-medium text-[#1c2620]">
                            Avg ₹{item.localAvgPrice}
                          </p>
                          {getPricePositionBadge(item)}
                        </td>

                        <td
                          className="px-4 py-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ToggleSwitch
                            checked={item.visibleOnStorefront}
                            onChange={() => handleToggleRowVisibility(item)}
                            label={`Toggle storefront visibility for ${item.name}`}
                          />
                        </td>

                        <td
                          className="px-5 py-3.5 text-right sm:px-6"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => selectProductForEdit(item)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition ${
                              isSelected
                                ? "border-[#067134] bg-[#067134] text-white"
                                : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                            }`}
                          >
                            <Pencil size={12} />
                            Edit
                          </button>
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
              {filteredProducts.length === 0
                ? "Showing 0 products"
                : `Showing ${startIdx + 1}–${Math.min(
                    startIdx + ITEMS_PER_PAGE,
                    filteredProducts.length,
                  )} of ${filteredProducts.length} products`}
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
          {/* QUICK PRICE & VISIBILITY EDITOR */}
          {selectedProduct && (
            <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
              <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Quick Price &amp; Visibility Editor
              </h2>

              <div className="mt-3">
                <p className="text-[14.5px] font-bold text-[#0d1410]">
                  {selectedProduct.name}
                </p>
                <p className="text-[12.5px] text-[#5c6860]">
                  {selectedProduct.brand} • {selectedProduct.category}
                </p>
              </div>

              <form
                onSubmit={handleSaveEditorChanges}
                className="mt-4 space-y-4"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="edit-selling-price"
                      className="mb-1.5 block text-[12.5px] font-semibold text-[#1c2620]"
                    >
                      Selling Price (₹)
                    </label>
                    <input
                      id="edit-selling-price"
                      type="number"
                      min={1}
                      value={draftSellingPrice}
                      onChange={(e) =>
                        setDraftSellingPrice(
                          Math.max(0, Number(e.target.value) || 0),
                        )
                      }
                      className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="edit-mrp"
                      className="mb-1.5 block text-[12.5px] font-semibold text-[#1c2620]"
                    >
                      MRP (₹)
                    </label>
                    <input
                      id="edit-mrp"
                      type="number"
                      min={1}
                      value={draftMrp}
                      onChange={(e) =>
                        setDraftMrp(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="edit-cost-price"
                    className="mb-1.5 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Cost Price (₹)
                  </label>
                  <input
                    id="edit-cost-price"
                    type="number"
                    min={0}
                    value={draftCostPrice}
                    onChange={(e) =>
                      setDraftCostPrice(
                        Math.max(0, Number(e.target.value) || 0),
                      )
                    }
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134] focus:ring-2 focus:ring-[#067134]/15"
                  />
                </div>

                {/* Live Margin Summary Strip */}
                <div
                  className={`rounded-[10px] px-3.5 py-2.5 text-[12.5px] font-semibold ${
                    draftMarginAmount >= 0
                      ? "bg-[#e9f6ec] text-[#067134]"
                      : "bg-[#fde8e8] text-[#b42318]"
                  }`}
                >
                  Est. Margin: ₹{draftMarginAmount} ({draftMarginPct}%) • Local
                  avg: ₹{selectedProduct.localAvgPrice}
                </div>

                {/* Visibility Toggles */}
                <div className="space-y-3 pt-0.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13.5px] font-medium text-[#1c2620]">
                      Visible on storefront
                    </span>
                    <ToggleSwitch
                      checked={draftVisible}
                      onChange={setDraftVisible}
                      label="Visible on storefront"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[13.5px] font-medium text-[#1c2620]">
                      Show price publicly
                    </span>
                    <ToggleSwitch
                      checked={draftShowPrice}
                      onChange={setDraftShowPrice}
                      label="Show price publicly"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSavingPrice}
                  className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#067134] text-[14px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingPrice ? "Saving..." : "Save Price Changes"}
                  <ArrowRight size={15} strokeWidth={2.3} />
                </button>
              </form>
            </div>
          )}

          {/* ADD FROM SHARED CATALOGUE */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
                  Add from Shared Catalogue
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
                  Popular items searched nearby
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatalogueModalOpen(true)}
                className="text-[12.5px] font-semibold text-[#067134] hover:underline"
              >
                View all
              </button>
            </div>

            <div className="mt-4 divide-y divide-[#edf1ee]">
              {sharedCatalogue.slice(0, 2).map((catItem) => {
                const isAdded = addedCatalogueIds.includes(catItem.id);
                const isAdding = addingCatalogueId === catItem.id;
                return (
                  <div
                    key={catItem.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[13.5px] font-semibold text-[#0d1410]">
                        {catItem.name}
                      </p>
                      <p className="text-[12px] text-[#66736b]">
                        MRP ₹{catItem.mrp} • Avg ₹{catItem.localAvgPrice}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isAdded || isAdding}
                      onClick={() => handleAddFromSharedCatalogue(catItem)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-3 py-1.5 text-[12px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        isAdded
                          ? "border-[#cce7d4] bg-[#e9f6ec] text-[#067134]"
                          : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                      }`}
                    >
                      {isAdded ? (
                        <>
                          <Check size={13} />
                          Added
                        </>
                      ) : isAdding ? (
                        "Adding..."
                      ) : (
                        <>
                          <Plus size={13} />
                          Add
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ADD CUSTOM PRODUCT MODAL */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[480px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-[18px] font-bold text-[#0d1410]">
                Add New Product
              </h3>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            {newFormError && (
              <p className="mt-3 rounded-lg border border-[#f3c6c6] bg-[#fef2f2] px-3 py-2 text-[12.5px] font-medium text-[#a62626]">
                {newFormError}
              </p>
            )}

            <form
              onSubmit={handleCreateCustomProduct}
              className="mt-4 space-y-3.5"
            >
              <div>
                <label
                  htmlFor="new-prod-name"
                  className="mb-1 block text-[13px] font-semibold text-[#1c2620]"
                >
                  Product Name
                </label>
                <input
                  id="new-prod-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Organic Moong Dal 1kg"
                  className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="new-prod-brand"
                    className="mb-1 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Brand
                  </label>
                  <input
                    id="new-prod-brand"
                    type="text"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="e.g., Tata Sampann"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-prod-cat"
                    className="mb-1 block text-[13px] font-semibold text-[#1c2620]"
                  >
                    Category
                  </label>
                  <select
                    id="new-prod-cat"
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as ProductCategory)
                    }
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor="new-prod-sell"
                    className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Selling (₹)
                  </label>
                  <input
                    id="new-prod-sell"
                    type="number"
                    min={1}
                    value={newSellingPrice}
                    onChange={(e) => setNewSellingPrice(e.target.value)}
                    placeholder="160"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-prod-mrp"
                    className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    MRP (₹)
                  </label>
                  <input
                    id="new-prod-mrp"
                    type="number"
                    min={1}
                    value={newMrp}
                    onChange={(e) => setNewMrp(e.target.value)}
                    placeholder="175"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="new-prod-cost"
                    className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]"
                  >
                    Cost (₹)
                  </label>
                  <input
                    id="new-prod-cost"
                    type="number"
                    min={0}
                    value={newCostPrice}
                    onChange={(e) => setNewCostPrice(e.target.value)}
                    placeholder="132"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] text-[#101813] outline-none focus:border-[#067134]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-[10px] bg-[#f6faf7] px-3.5 py-2.5">
                <span className="text-[13px] font-medium text-[#1c2620]">
                  Publish immediately on storefront
                </span>
                <ToggleSwitch
                  checked={newVisible}
                  onChange={setNewVisible}
                  label="Publish immediately on storefront"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="rounded-[10px] border border-[#dce4de] px-4 py-2 text-[13.5px] font-semibold text-[#2c3830] hover:bg-[#f6faf7]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingProduct}
                  className="rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isCreatingProduct ? "Adding..." : "Add Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SHARED CATALOGUE BROWSE MODAL */}
      {catalogueModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[540px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[18px] font-bold text-[#0d1410]">
                  Browse Shared Catalogue
                </h3>
                <p className="text-[12.5px] text-[#5c6860]">
                  One-click add verified local retail products to your shop
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCatalogueModalOpen(false)}
                aria-label="Close shared catalogue"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-[10px] border border-[#dce4de] bg-[#fafcfa] px-3 py-2 focus-within:border-[#067134] focus-within:bg-white">
              <Search size={16} className="text-[#66736b]" />
              <input
                type="search"
                value={catalogueSearch}
                onChange={(e) => setCatalogueSearch(e.target.value)}
                placeholder="Search catalogue by product, brand, or category..."
                className="w-full bg-transparent text-[13.5px] text-[#101813] outline-none placeholder:text-[#7a877f]"
              />
            </div>

            <div className="mt-4 max-h-[320px] divide-y divide-[#edf1ee] overflow-y-auto">
              {filteredCatalogueItems.length === 0 ? (
                <p className="py-8 text-center text-[13.5px] text-[#5c6860]">
                  No shared catalogue items match &ldquo;{catalogueSearch}
                  &rdquo;.
                </p>
              ) : (
                filteredCatalogueItems.map((catItem) => {
                  const isAdded = addedCatalogueIds.includes(catItem.id);
                  const isAdding = addingCatalogueId === catItem.id;
                  return (
                    <div
                      key={catItem.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold text-[#0d1410]">
                          {catItem.name}
                        </p>
                        <p className="text-[12px] text-[#66736b]">
                          {catItem.brand} • MRP ₹{catItem.mrp} • Local Avg ₹
                          {catItem.localAvgPrice} • {catItem.localSearches}{" "}
                          searches
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={isAdded || isAdding}
                        onClick={() => handleAddFromSharedCatalogue(catItem)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-3 py-1.5 text-[12.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                          isAdded
                            ? "border-[#cce7d4] bg-[#e9f6ec] text-[#067134]"
                            : "border-[#067134] bg-[#067134] text-white hover:bg-[#055c2a]"
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check size={13} />
                            Added
                          </>
                        ) : isAdding ? (
                          "Adding..."
                        ) : (
                          <>
                            <Plus size={13} />
                            Add
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}