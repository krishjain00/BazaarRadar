"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FolderPlus,
  ImagePlus,
  Layers,
  Pencil,
  Percent,
  Plus,
  Tag,
  Trash2,
  X,
} from "lucide-react";

import { useShopkeeperWorkspace } from "@/components/shopkeeper/ShopkeeperShell";
import { buildUpsertFromRaw } from "@/features/shops/liveHelpers";
import {
  addProductVariant,
  createShopCategory,
  createShopProduct,
  deleteProductImage,
  deleteProductVariant,
  deleteShopCategory,
  deleteShopProduct,
  fetchShopCategories,
  fetchShopProducts,
  resolveMediaUrl,
  updateProductVariant,
  updateShopCategory,
  updateShopProduct,
  uploadProductImage,
  type Product,
  type ProductVariant,
  type ProductVariantCreatePayload,
  type ShopCategory,
} from "@/lib/api/catalogue";
import { ApiError } from "@/lib/api/client";
import {
  getShopInventory,
  upsertInventory,
  type InventoryResponse,
} from "@/lib/api/inventory";
import { isUuid } from "@/lib/api/location";
import { getAccessToken } from "@/lib/auth/session";

type InventoryByVariantMap = Map<string, InventoryResponse>;
type FilterTab = "all" | "visible" | "hidden" | "low_stock";

interface VariantDraftRow {
  tempId: string;
  variant_label: string;
  size: string;
  color: string;
  price: string;
  mrp: string;
  cost: string;
  initial_stock: string;
}

const ITEMS_PER_PAGE = 6;

function toNum(v: number | string | null | undefined): number {
  const n = Number(v ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function makeTempId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function formatPriceRange(prod: Product): string {
  if (prod.min_price == null) return "₹0";
  const min = Math.round(toNum(prod.min_price));
  const max = Math.round(toNum(prod.max_price ?? prod.min_price));
  if (min === max) return `₹${min.toLocaleString("en-IN")}`;
  return `₹${min.toLocaleString("en-IN")} – ₹${max.toLocaleString("en-IN")}`;
}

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

export default function ProductsPricingClient() {
  const searchParams = useSearchParams();
  const { searchQuery, setListedProductsCount, activeShop } =
    useShopkeeperWorkspace();
  const activeShopId = activeShop?.id;

  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const inventoryByVariantRef = useRef<InventoryByVariantMap>(new Map());

  // Filters & Pagination
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState(1);

  // Selected Product & Variant in Right Editor
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(
    null,
  );
  const [editorTab, setEditorTab] = useState<"pricing" | "photos" | "details">(
    "pricing",
  );

  // Right Editor Drafts (Variant Pricing + Visibility)
  const [draftVariantLabel, setDraftVariantLabel] = useState("");
  const [draftSellingPrice, setDraftSellingPrice] = useState<number>(0);
  const [draftMrp, setDraftMrp] = useState<number>(0);
  const [draftCostPrice, setDraftCostPrice] = useState<number>(0);
  const [draftVisible, setDraftVisible] = useState<boolean>(true);
  const [draftShowPrice, setDraftShowPrice] = useState<boolean>(true);
  const [isSavingEditor, setIsSavingEditor] = useState(false);

  // Right Editor Drafts (Product Details)
  const [draftProdName, setDraftProdName] = useState("");
  const [draftProdBrand, setDraftProdBrand] = useState("");
  const [draftProdCategoryId, setDraftProdCategoryId] = useState("");
  const [draftProdDesc, setDraftProdDesc] = useState("");

  // Add Variant Inline State (inside Right Editor)
  const [showAddVariantForm, setShowAddVariantForm] = useState(false);
  const [addVarLabel, setAddVarLabel] = useState("");
  const [addVarSize, setAddVarSize] = useState("");
  const [addVarColor, setAddVarColor] = useState("");
  const [addVarPrice, setAddVarPrice] = useState("");
  const [addVarMrp, setAddVarMrp] = useState("");
  const [addVarStock, setAddVarStock] = useState("5");
  const [isMutatingVariant, setIsMutatingVariant] = useState(false);

  // Photos Upload State
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  // Category Manager Modal + Inline Quick Add
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");
  const [isCategoryBusy, setIsCategoryBusy] = useState(false);

  // Add New Product Modal
  const [addModalOpen, setAddModalOpen] = useState(
    searchParams.get("action") === "new",
  );
  const [newName, setNewName] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newCategoryId, setNewCategoryId] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newVisible, setNewVisible] = useState(true);
  const [newMode, setNewMode] = useState<"simple" | "variants">("simple");
  const [newSellingPrice, setNewSellingPrice] = useState("");
  const [newMrp, setNewMrp] = useState("");
  const [newCostPrice, setNewCostPrice] = useState("");
  const [newInitialStock, setNewInitialStock] = useState("10");
  const [newFiles, setNewFiles] = useState<File[]>([]);
  const [newFormError, setNewFormError] = useState<string | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState(false);

  // Bulk Variant Generator inside Add Product Modal
  const [genSizes, setGenSizes] = useState("S, M, L, XL");
  const [genColors, setGenColors] = useState("");
  const [genPrice, setGenPrice] = useState("");
  const [genMrp, setGenMrp] = useState("");
  const [genCost, setGenCost] = useState("");
  const [genStock, setGenStock] = useState("5");
  const [variantDrafts, setVariantDrafts] = useState<VariantDraftRow[]>([]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const syncEditorForVariant = useCallback(
    (prod: Product, variant: ProductVariant | undefined) => {
      setDraftProdName(prod.name);
      setDraftProdBrand(prod.brand ?? "");
      setDraftProdCategoryId(prod.category_id ?? "");
      setDraftProdDesc(prod.description ?? "");

      if (!variant) {
        setSelectedVariantId(null);
        return;
      }

      const rawInv = inventoryByVariantRef.current.get(variant.id);
      const selling = Math.round(toNum(rawInv?.selling_price ?? variant.price));
      const mrp = Math.round(toNum(variant.mrp ?? selling));
      const cost = Math.round(
        toNum(rawInv?.purchase_price ?? Math.round(selling * 0.8)),
      );

      setSelectedVariantId(variant.id);
      setDraftVariantLabel(variant.variant_label);
      setDraftSellingPrice(selling);
      setDraftMrp(mrp);
      setDraftCostPrice(cost);
      setDraftVisible(rawInv ? rawInv.is_public : prod.is_active);
      setDraftShowPrice(rawInv ? rawInv.price_is_public : true);
    },
    [],
  );

  const loadShopCatalogue = useCallback(
    async (preserveSelection = true) => {
      if (!activeShopId || !isUuid(activeShopId)) {
        setLoading(false);
        return;
      }

      setLoadError(null);
      try {
        const [cats, prods, invList] = await Promise.all([
          fetchShopCategories(activeShopId, true),
          fetchShopProducts(activeShopId, { includeInactive: true }),
          getShopInventory(activeShopId).catch(() => [] as InventoryResponse[]),
        ]);

        const invMap: InventoryByVariantMap = new Map();
        for (const inv of invList) {
          invMap.set(inv.variant_id, inv);
        }
        inventoryByVariantRef.current = invMap;

        setCategories(cats);
        setProducts(prods);
        setListedProductsCount(prods.length);

        if (prods.length > 0) {
          const targetProd =
            preserveSelection && selectedProductId
              ? (prods.find((p) => p.id === selectedProductId) ?? prods[0])
              : prods[0];
          setSelectedProductId(targetProd.id);

          const targetVar =
            preserveSelection && selectedVariantId
              ? (targetProd.variants.find((v) => v.id === selectedVariantId) ??
                targetProd.variants[0])
              : targetProd.variants[0];
          syncEditorForVariant(targetProd, targetVar);
        } else {
          setSelectedProductId(null);
          setSelectedVariantId(null);
        }
      } catch (err) {
        setLoadError(
          err instanceof Error
            ? err.message
            : "Could not load your shop catalogue.",
        );
      } finally {
        setLoading(false);
      }
    },
    [
      activeShopId,
      selectedProductId,
      selectedVariantId,
      setListedProductsCount,
      syncEditorForVariant,
    ],
  );

  useEffect(() => {
    setLoading(true);
    loadShopCatalogue(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeShopId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? products[0] ?? null,
    [products, selectedProductId],
  );

  const selectedVariant = useMemo(
    () =>
      selectedProduct?.variants.find((v) => v.id === selectedVariantId) ??
      selectedProduct?.variants[0] ??
      null,
    [selectedProduct, selectedVariantId],
  );

  const selectProduct = (prod: Product) => {
    setSelectedProductId(prod.id);
    setShowAddVariantForm(false);
    syncEditorForVariant(prod, prod.variants[0]);
  };

  // KPI Metrics (100% Live from Shop's Own Products & Inventory)
  const stats = useMemo(() => {
    const total = products.length;
    const visible = products.filter((p) => p.is_active).length;
    const hidden = total - visible;
    const totalVariants = products.reduce(
      (sum, p) => sum + p.variants.length,
      0,
    );
    const lowStock = products.filter((p) => toNum(p.total_stock) <= 5).length;

    let marginSum = 0;
    let marginCount = 0;
    for (const p of products) {
      for (const v of p.variants) {
        const inv = inventoryByVariantRef.current.get(v.id);
        const sell = toNum(inv?.selling_price ?? v.price);
        if (sell > 0 && inv?.purchase_price != null) {
          const cost = toNum(inv.purchase_price);
          marginSum += ((sell - cost) / sell) * 100;
          marginCount += 1;
        }
      }
    }

    return {
      total,
      visible,
      hidden,
      totalVariants,
      lowStock,
      avgMarginPct:
        marginCount > 0 ? (marginSum / marginCount).toFixed(1) : "—",
    };
  }, [products]);

  // Filtered Table Products
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return products.filter((item) => {
      if (activeTab === "visible" && !item.is_active) return false;
      if (activeTab === "hidden" && item.is_active) return false;
      if (activeTab === "low_stock" && toNum(item.total_stock) > 5) {
        return false;
      }

      if (categoryFilter === "uncategorized" && item.category_id !== null) {
        return false;
      }
      if (
        categoryFilter !== "all" &&
        categoryFilter !== "uncategorized" &&
        item.category_id !== categoryFilter
      ) {
        return false;
      }

      if (q) {
        const matches =
          item.name.toLowerCase().includes(q) ||
          (item.brand ?? "").toLowerCase().includes(q) ||
          (item.category_name ?? "").toLowerCase().includes(q) ||
          item.variants.some((v) =>
            v.variant_label.toLowerCase().includes(q),
          );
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

  // ==================== CATEGORY HANDLERS ====================

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getAccessToken();
    if (!activeShopId || !token || !newCategoryName.trim()) return;

    setIsCategoryBusy(true);
    try {
      await createShopCategory(
        activeShopId,
        { name: newCategoryName.trim(), display_order: categories.length },
        token,
      );
      setNewCategoryName("");
      showToast("Category added to your shop.");
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not add category.",
      );
    } finally {
      setIsCategoryBusy(false);
    }
  };

  const handleRenameCategory = async (catId: string) => {
    const token = getAccessToken();
    if (!activeShopId || !token || !editingCatName.trim()) return;

    setIsCategoryBusy(true);
    try {
      await updateShopCategory(
        activeShopId,
        catId,
        { name: editingCatName.trim() },
        token,
      );
      setEditingCatId(null);
      setEditingCatName("");
      showToast("Category renamed.");
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not rename category.",
      );
    } finally {
      setIsCategoryBusy(false);
    }
  };

  const handleDeleteCategory = async (cat: ShopCategory) => {
    const token = getAccessToken();
    if (!activeShopId || !token) return;

    const confirmMsg =
      cat.product_count > 0
        ? `Delete "${cat.name}"? Its ${cat.product_count} product(s) will move to Uncategorized (not deleted).`
        : `Delete category "${cat.name}"?`;
    if (!window.confirm(confirmMsg)) return;

    setIsCategoryBusy(true);
    try {
      await deleteShopCategory(activeShopId, cat.id, token);
      if (categoryFilter === cat.id) setCategoryFilter("all");
      showToast(`Deleted "${cat.name}".`);
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete category.",
      );
    } finally {
      setIsCategoryBusy(false);
    }
  };

  // ==================== ROW ACTIONS ====================

  const handleToggleProductActive = async (item: Product) => {
    const token = getAccessToken();
    if (!activeShopId || !token) return;

    const nextActive = !item.is_active;
    try {
      await updateShopProduct(
        activeShopId,
        item.id,
        { is_active: nextActive },
        token,
      );
      showToast(
        `${item.name} is now ${nextActive ? "visible" : "hidden"} on storefront.`,
      );
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update visibility.",
      );
    }
  };

  const handleDeleteProduct = async (item: Product) => {
    const token = getAccessToken();
    if (!activeShopId || !token) return;
    if (
      !window.confirm(
        `Delete "${item.name}"? Past sales records will stay intact.`,
      )
    ) {
      return;
    }

    try {
      await deleteShopProduct(activeShopId, item.id, token);
      showToast(`Deleted ${item.name}.`);
      await loadShopCatalogue(false);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete product.",
      );
    }
  };

  // ==================== RIGHT EDITOR HANDLERS ====================

  const handleSaveVariantPricing = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getAccessToken();
    if (!activeShopId || !token || !selectedProduct || !selectedVariant) return;

    const cleanSelling = Math.max(0, Math.round(draftSellingPrice));
    const cleanMrp = Math.max(cleanSelling, Math.round(draftMrp));
    const cleanCost = Math.max(0, Math.round(draftCostPrice));

    setIsSavingEditor(true);
    try {
      await updateProductVariant(
        activeShopId,
        selectedProduct.id,
        selectedVariant.id,
        {
          variant_label: draftVariantLabel.trim() || selectedVariant.variant_label,
          price: cleanSelling,
          mrp: cleanMrp,
        },
        token,
      );

      const rawInv = inventoryByVariantRef.current.get(selectedVariant.id);
      if (rawInv) {
        const updatedInv = await upsertInventory(
          buildUpsertFromRaw(rawInv, {
            selling_price: cleanSelling,
            purchase_price: cleanCost,
            is_public: draftVisible,
            price_is_public: draftShowPrice,
          }),
        );
        inventoryByVariantRef.current.set(updatedInv.variant_id, updatedInv);
      } else {
        const createdInv = await upsertInventory({
          shop_id: activeShopId,
          variant_id: selectedVariant.id,
          stock_quantity: toNum(selectedVariant.stock_quantity),
          selling_price: cleanSelling,
          purchase_price: cleanCost,
          minimum_stock: 5,
          is_public: draftVisible,
          price_is_public: draftShowPrice,
          stock_status_is_public: true,
        });
        inventoryByVariantRef.current.set(createdInv.variant_id, createdInv);
      }

      showToast(
        `Saved ${selectedProduct.name} (${draftVariantLabel || selectedVariant.variant_label}).`,
      );
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Could not save changes.",
      );
    } finally {
      setIsSavingEditor(false);
    }
  };

  const handleSaveProductDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getAccessToken();
    if (!activeShopId || !token || !selectedProduct || !draftProdName.trim()) {
      return;
    }

    setIsSavingEditor(true);
    try {
      await updateShopProduct(
        activeShopId,
        selectedProduct.id,
        {
          name: draftProdName.trim(),
          brand: draftProdBrand.trim() || null,
          description: draftProdDesc.trim() || null,
          category_id: draftProdCategoryId || null,
          clear_category: !draftProdCategoryId,
        },
        token,
      );
      showToast("Product details updated.");
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update details.",
      );
    } finally {
      setIsSavingEditor(false);
    }
  };

  const handleAddVariantToSelected = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = getAccessToken();
    if (!activeShopId || !token || !selectedProduct) return;

    const price = Number(addVarPrice);
    if (!addVarLabel.trim() || !Number.isFinite(price) || addVarPrice === "") {
      showToast("Enter a variant label and valid price.");
      return;
    }

    setIsMutatingVariant(true);
    try {
      const attrs: Record<string, string> = {};
      if (addVarSize.trim()) attrs.size = addVarSize.trim();
      if (addVarColor.trim()) attrs.color = addVarColor.trim();

      const created = await addProductVariant(
        activeShopId,
        selectedProduct.id,
        {
          variant_label: addVarLabel.trim(),
          attributes: attrs,
          price,
          mrp: addVarMrp !== "" ? Number(addVarMrp) : null,
          initial_stock: Number(addVarStock || 0),
        },
        token,
      );

      setAddVarLabel("");
      setAddVarSize("");
      setAddVarColor("");
      setAddVarPrice("");
      setAddVarMrp("");
      setAddVarStock("5");
      setShowAddVariantForm(false);
      setSelectedVariantId(created.id);
      showToast(`Added variant "${created.variant_label}".`);
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not add variant.",
      );
    } finally {
      setIsMutatingVariant(false);
    }
  };

  const handleDeleteSelectedVariant = async () => {
    const token = getAccessToken();
    if (!activeShopId || !token || !selectedProduct || !selectedVariant) return;
    if (selectedProduct.variants.length <= 1) {
      showToast("A product needs at least one variant.");
      return;
    }
    if (!window.confirm(`Remove variant "${selectedVariant.variant_label}"?`)) {
      return;
    }

    setIsMutatingVariant(true);
    try {
      await deleteProductVariant(
        activeShopId,
        selectedProduct.id,
        selectedVariant.id,
        token,
      );
      setSelectedVariantId(null);
      showToast("Variant removed.");
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not remove variant.",
      );
    } finally {
      setIsMutatingVariant(false);
    }
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const token = getAccessToken();
    if (!activeShopId || !token || !selectedProduct || !e.target.files?.length) {
      return;
    }
    const file = e.target.files[0];
    setIsUploadingPhoto(true);
    try {
      await uploadProductImage(activeShopId, selectedProduct.id, file, token, {
        isPrimary: selectedProduct.images.length === 0,
      });
      showToast("Product photo uploaded.");
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Photo upload failed.");
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleDeletePhoto = async (imageId: string) => {
    const token = getAccessToken();
    if (!activeShopId || !token || !selectedProduct) return;

    setIsUploadingPhoto(true);
    try {
      await deleteProductImage(activeShopId, selectedProduct.id, imageId, token);
      showToast("Photo removed.");
      await loadShopCatalogue(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not delete photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  // ==================== ADD NEW PRODUCT MODAL HANDLERS ====================

  const handleGenerateVariantMatrix = () => {
    const sizes = genSizes
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const colors = genColors
      .split(",")
      .map((c) => c.trim())
      .filter(Boolean);

    if (sizes.length === 0 && colors.length === 0) {
      setNewFormError("Enter at least one size or color (comma separated).");
      return;
    }

    const rows: VariantDraftRow[] = [];
    if (sizes.length > 0 && colors.length > 0) {
      for (const s of sizes) {
        for (const c of colors) {
          rows.push({
            tempId: makeTempId(),
            variant_label: `${s} • ${c}`,
            size: s,
            color: c,
            price: genPrice,
            mrp: genMrp,
            cost: genCost,
            initial_stock: genStock || "0",
          });
        }
      }
    } else if (sizes.length > 0) {
      for (const s of sizes) {
        rows.push({
          tempId: makeTempId(),
          variant_label: s,
          size: s,
          color: "",
          price: genPrice,
          mrp: genMrp,
          cost: genCost,
          initial_stock: genStock || "0",
        });
      }
    } else {
      for (const c of colors) {
        rows.push({
          tempId: makeTempId(),
          variant_label: c,
          size: "",
          color: c,
          price: genPrice,
          mrp: genMrp,
          cost: genCost,
          initial_stock: genStock || "0",
        });
      }
    }

    setVariantDrafts(rows);
    setNewFormError(null);
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewFormError(null);

    const token = getAccessToken();
    if (!activeShopId || !isUuid(activeShopId) || !token) {
      setNewFormError("Please sign in with an active shop first.");
      return;
    }

    const trimmedName = newName.trim();
    if (!trimmedName) {
      setNewFormError("Product name is required.");
      return;
    }

    setIsCreatingProduct(true);
    try {
      let variantsPayload: ProductVariantCreatePayload[] = [];
      let defaultPrice: number | null = null;
      let defaultMrp: number | null = null;
      let initialStock = 0;

      if (newMode === "variants") {
        if (variantDrafts.length === 0) {
          throw new Error(
            "Click 'Generate Variants' or '+ Add Row' to add at least one variation.",
          );
        }
        variantsPayload = variantDrafts.map((row, idx) => {
          const price = Number(row.price);
          if (!row.variant_label.trim()) {
            throw new Error(`Variant row ${idx + 1}: label is required.`);
          }
          if (!Number.isFinite(price) || price < 0 || row.price === "") {
            throw new Error(`Variant row ${idx + 1}: valid price is required.`);
          }
          const attrs: Record<string, string> = {};
          if (row.size.trim()) attrs.size = row.size.trim();
          if (row.color.trim()) attrs.color = row.color.trim();

          return {
            variant_label: row.variant_label.trim(),
            attributes: attrs,
            price,
            mrp: row.mrp !== "" ? Number(row.mrp) : null,
            purchase_price: row.cost !== "" ? Number(row.cost) : null,
            initial_stock: Number(row.initial_stock || 0),
            is_default: idx === 0,
            is_public: newVisible,
          };
        });
      } else {
        const selling = Number(newSellingPrice);
        if (!Number.isFinite(selling) || selling <= 0) {
          throw new Error("Please enter a valid selling price.");
        }
        defaultPrice = selling;
        defaultMrp = newMrp !== "" ? Number(newMrp) : null;
        initialStock = Number(newInitialStock || 0);

        // Pass explicit Standard variant so cost price & visibility save in 1 shot
        variantsPayload = [
          {
            variant_label: "Standard",
            attributes: {},
            price: selling,
            mrp: defaultMrp,
            purchase_price: newCostPrice !== "" ? Number(newCostPrice) : null,
            initial_stock: initialStock,
            is_default: true,
            is_public: newVisible,
          },
        ];
      }

      const created = await createShopProduct(
        activeShopId,
        {
          name: trimmedName,
          brand: newBrand.trim() || null,
          category_id: newCategoryId || null,
          description: newDescription.trim() || null,
          is_active: newVisible,
          default_price: defaultPrice,
          default_mrp: defaultMrp,
          initial_stock: initialStock,
          variants: variantsPayload,
        },
        token,
      );

      for (let i = 0; i < newFiles.length; i++) {
        await uploadProductImage(activeShopId, created.id, newFiles[i], token, {
          isPrimary: i === 0,
        });
      }

      // Reset modal
      setAddModalOpen(false);
      setNewName("");
      setNewBrand("");
      setNewCategoryId("");
      setNewDescription("");
      setNewSellingPrice("");
      setNewMrp("");
      setNewCostPrice("");
      setNewInitialStock("10");
      setNewVisible(true);
      setNewMode("simple");
      setNewFiles([]);
      setVariantDrafts([]);

      setSelectedProductId(created.id);
      setCurrentPage(1);
      showToast(`${created.name} added to your shop.`);
      await loadShopCatalogue(true);
    } catch (err) {
      setNewFormError(
        err instanceof Error ? err.message : "Could not create product.",
      );
    } finally {
      setIsCreatingProduct(false);
    }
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

      {loadError && (
        <div className="rounded-[14px] border border-[#f3c6c6] bg-[#fef2f2] px-4 py-3 text-[13px] font-medium text-[#a62626]">
          {loadError}
        </div>
      )}

      {/* 4 KPI STAT CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <ClipboardList size={16} className="text-[#067134]" />
            <span>Active Products</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {stats.total} products
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            {stats.visible} live on storefront
          </p>
        </div>

        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <Tag size={15} className="text-[#067134]" />
            <span>Shop Categories</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {categories.length} categories
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            100% self-managed menu
          </p>
        </div>

        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
            <Layers size={15} className="text-[#067134]" />
            <span>Total Variants</span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {stats.totalVariants} SKUs
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Sizes, colors &amp; packs
          </p>
        </div>

        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <Percent size={15} className="text-[#067134]" />
              <span>Average Margin</span>
            </div>
            {stats.lowStock > 0 && (
              <span className="rounded-md bg-[#fef3d6] px-2 py-0.5 text-[11px] font-semibold text-[#9a6310]">
                {stats.lowStock} low stock
              </span>
            )}
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {stats.avgMarginPct === "—" ? "—" : `${stats.avgMarginPct}%`}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Across priced variants
          </p>
        </div>
      </section>

      {/* FILTER & ACTION TOOLBAR */}
      <section className="flex flex-col justify-between gap-3 rounded-[16px] border border-[#e6ede8] bg-white p-3.5 shadow-[0_2px_10px_rgba(12,62,32,0.03)] xl:flex-row xl:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "all" as const, label: `All (${stats.total})` },
            { key: "visible" as const, label: `Live (${stats.visible})` },
            { key: "hidden" as const, label: `Hidden (${stats.hidden})` },
            {
              key: "low_stock" as const,
              label: `Low Stock (${stats.lowStock})`,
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
                setCategoryFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter by shop category"
              className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-3.5 pr-8 text-[13px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
            >
              <option value="all">Category: All</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.product_count})
                </option>
              ))}
              <option value="uncategorized">Uncategorized</option>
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
            onClick={() => setCategoryModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-[#dce4de] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
          >
            <FolderPlus size={14} />
            Manage Categories
          </button>

          <button
            type="button"
            onClick={() => {
              setNewFormError(null);
              setAddModalOpen(true);
            }}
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
              Store Products, Variants &amp; Pricing
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5c6860]">
              Click any item to edit its sizes/variants, prices, photos, and storefront visibility
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-[13.5px]">
              <thead>
                <tr className="border-y border-[#edf1ee] bg-[#f8fbf9] text-[12px] font-semibold text-[#556259]">
                  <th className="px-5 py-3 sm:px-6">Product</th>
                  <th className="px-4 py-3">Price / Variants</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Live</th>
                  <th className="px-5 py-3 text-right sm:px-6">Actions</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#edf1ee]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center text-[13.5px] text-[#5c6860]"
                    >
                      Loading your shop catalogue...
                    </td>
                  </tr>
                ) : paginatedProducts.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center text-[13.5px] text-[#5c6860]"
                    >
                      {products.length === 0
                        ? 'No products yet. Click "+ Add Product" to list your first item.'
                        : "No products match the selected filters."}
                    </td>
                  </tr>
                ) : (
                  paginatedProducts.map((item) => {
                    const isSelected = selectedProduct?.id === item.id;
                    const thumb = resolveMediaUrl(item.primary_image_url);
                    const totalStock = toNum(item.total_stock);

                    return (
                      <tr
                        key={item.id}
                        onClick={() => selectProduct(item)}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? "bg-[#eef8f1] shadow-[inset_3px_0_0_0_#067134]"
                            : "hover:bg-[#fafcfa]"
                        }`}
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <div className="flex items-center gap-3">
                            <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[10px] border border-[#e6ede8] bg-[#f4f8f5]">
                              {thumb ? (
                                <img
                                  src={thumb}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[#8fa095]">
                                  <ImagePlus size={16} />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#0d1410]">
                                {item.name}
                              </p>
                              <p className="text-[12px] text-[#66736b]">
                                {item.category_name ?? "Uncategorized"}
                                {item.brand ? ` • ${item.brand}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="font-bold text-[#0d1410]">
                            {formatPriceRange(item)}
                          </p>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {item.variants.slice(0, 3).map((v) => (
                              <span
                                key={v.id}
                                className="rounded bg-[#f1f6f3] px-1.5 py-0.5 text-[11px] font-medium text-[#2c3830]"
                              >
                                {v.variant_label}
                              </span>
                            ))}
                            {item.variants.length > 3 && (
                              <span className="rounded bg-[#e3f5e8] px-1.5 py-0.5 text-[11px] font-semibold text-[#067134]">
                                +{item.variants.length - 3}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${
                              totalStock <= 0
                                ? "bg-[#fde8e8] text-[#b42318]"
                                : totalStock <= 5
                                  ? "bg-[#fef3d6] text-[#9a6310]"
                                  : "bg-[#e3f5e8] text-[#067134]"
                            }`}
                          >
                            {totalStock} in stock
                          </span>
                        </td>

                        <td
                          className="px-4 py-3.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <ToggleSwitch
                            checked={item.is_active}
                            onChange={() => handleToggleProductActive(item)}
                            label={`Toggle storefront visibility for ${item.name}`}
                          />
                        </td>

                        <td
                          className="px-5 py-3.5 text-right sm:px-6"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => selectProduct(item)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[12px] font-semibold transition ${
                                isSelected
                                  ? "border-[#067134] bg-[#067134] text-white"
                                  : "border-[#d6e0d9] bg-white text-[#1c2620] hover:border-[#067134] hover:text-[#067134]"
                              }`}
                            >
                              <Pencil size={12} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(item)}
                              aria-label={`Delete ${item.name}`}
                              className="rounded-lg border border-[#f2d0d0] p-1.5 text-[#b42318] transition hover:bg-[#fef2f2]"
                            >
                              <Trash2 size={13} />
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
          {/* QUICK PRODUCT / VARIANT / PHOTO EDITOR */}
          {selectedProduct ? (
            <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="truncate text-[16px] font-bold tracking-[-0.015em] text-[#0d1410]">
                    {selectedProduct.name}
                  </h2>
                  <p className="text-[12px] text-[#5c6860]">
                    {selectedProduct.category_name ?? "Uncategorized"}
                    {selectedProduct.brand ? ` • ${selectedProduct.brand}` : ""}
                  </p>
                </div>
              </div>

              {/* Editor Mode Tabs */}
              <div className="mt-3 grid grid-cols-3 gap-1 rounded-[10px] bg-[#f4f8f5] p-1 text-[12px] font-semibold">
                {(
                  [
                    { key: "pricing", label: "Variants" },
                    {
                      key: "photos",
                      label: `Photos (${selectedProduct.images.length})`,
                    },
                    { key: "details", label: "Details" },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setEditorTab(t.key)}
                    className={`rounded-[8px] py-1.5 transition ${
                      editorTab === t.key
                        ? "bg-white text-[#067134] shadow-xs"
                        : "text-[#556259] hover:text-[#0d1410]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* TAB 1: VARIANTS & PRICING */}
              {editorTab === "pricing" && (
                <div className="mt-4 space-y-4">
                  {/* Variant Selector Pills */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-[#2c3830]">
                        Select Variant ({selectedProduct.variants.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowAddVariantForm((v) => !v)}
                        className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#067134] hover:underline"
                      >
                        <Plus size={12} />
                        {showAddVariantForm ? "Close" : "Add Size/Variant"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedProduct.variants.map((v) => {
                        const active = selectedVariant?.id === v.id;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() =>
                              syncEditorForVariant(selectedProduct, v)
                            }
                            className={`rounded-lg border px-2.5 py-1 text-[12px] font-semibold transition ${
                              active
                                ? "border-[#067134] bg-[#eef8f1] text-[#067134]"
                                : "border-[#dce4de] bg-white text-[#28342d] hover:border-[#067134]"
                            }`}
                          >
                            {v.variant_label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Inline Add Variant Form */}
                  {showAddVariantForm && (
                    <form
                      onSubmit={handleAddVariantToSelected}
                      className="space-y-2.5 rounded-[12px] border border-[#dce4de] bg-[#f8fbf9] p-3"
                    >
                      <p className="text-[12px] font-bold text-[#0d1410]">
                        New Variant (e.g. XL • Blue or 500g)
                      </p>
                      <input
                        type="text"
                        required
                        value={addVarLabel}
                        onChange={(e) => setAddVarLabel(e.target.value)}
                        placeholder="Variant Label *"
                        className="h-[36px] w-full rounded-lg border border-[#dce4de] bg-white px-2.5 text-[12.5px] outline-none focus:border-[#067134]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={addVarSize}
                          onChange={(e) => setAddVarSize(e.target.value)}
                          placeholder="Size (optional)"
                          className="h-[34px] rounded-lg border border-[#dce4de] bg-white px-2.5 text-[12px]"
                        />
                        <input
                          type="text"
                          value={addVarColor}
                          onChange={(e) => setAddVarColor(e.target.value)}
                          placeholder="Color (optional)"
                          className="h-[34px] rounded-lg border border-[#dce4de] bg-white px-2.5 text-[12px]"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="number"
                          required
                          min={0}
                          value={addVarPrice}
                          onChange={(e) => setAddVarPrice(e.target.value)}
                          placeholder="Price ₹ *"
                          className="h-[34px] rounded-lg border border-[#dce4de] bg-white px-2 text-[12px]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={addVarMrp}
                          onChange={(e) => setAddVarMrp(e.target.value)}
                          placeholder="MRP ₹"
                          className="h-[34px] rounded-lg border border-[#dce4de] bg-white px-2 text-[12px]"
                        />
                        <input
                          type="number"
                          min={0}
                          value={addVarStock}
                          onChange={(e) => setAddVarStock(e.target.value)}
                          placeholder="Stock"
                          className="h-[34px] rounded-lg border border-[#dce4de] bg-white px-2 text-[12px]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={isMutatingVariant}
                        className="w-full rounded-lg bg-[#067134] py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#055c2a] disabled:opacity-60"
                      >
                        {isMutatingVariant ? "Adding..." : "+ Add Variant"}
                      </button>
                    </form>
                  )}

                  {/* Selected Variant Price Editor */}
                  {selectedVariant && (
                    <form
                      onSubmit={handleSaveVariantPricing}
                      className="space-y-3.5"
                    >
                      <div>
                        <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                          Variant Label
                        </label>
                        <input
                          type="text"
                          value={draftVariantLabel}
                          onChange={(e) => setDraftVariantLabel(e.target.value)}
                          className="h-[38px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] font-medium text-[#0d1410] outline-none focus:border-[#067134]"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                            Selling Price (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={draftSellingPrice}
                            onChange={(e) =>
                              setDraftSellingPrice(
                                Math.max(0, Number(e.target.value) || 0),
                              )
                            }
                            className="h-[40px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                            MRP (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={draftMrp}
                            onChange={(e) =>
                              setDraftMrp(
                                Math.max(0, Number(e.target.value) || 0),
                              )
                            }
                            className="h-[40px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                          Cost Price (₹)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={draftCostPrice}
                          onChange={(e) =>
                            setDraftCostPrice(
                              Math.max(0, Number(e.target.value) || 0),
                            )
                          }
                          className="h-[40px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[14px] font-semibold text-[#0d1410] outline-none focus:border-[#067134]"
                        />
                      </div>

                      <div
                        className={`rounded-[10px] px-3.5 py-2 text-[12.5px] font-semibold ${
                          draftMarginAmount >= 0
                            ? "bg-[#e9f6ec] text-[#067134]"
                            : "bg-[#fde8e8] text-[#b42318]"
                        }`}
                      >
                        Est. Margin: ₹{draftMarginAmount} ({draftMarginPct}%) •
                        Stock: {toNum(selectedVariant.stock_quantity)}
                      </div>

                      <div className="space-y-2.5 pt-0.5">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[13px] font-medium text-[#1c2620]">
                            Visible on storefront
                          </span>
                          <ToggleSwitch
                            checked={draftVisible}
                            onChange={setDraftVisible}
                            label="Visible on storefront"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[13px] font-medium text-[#1c2620]">
                            Show price publicly
                          </span>
                          <ToggleSwitch
                            checked={draftShowPrice}
                            onChange={setDraftShowPrice}
                            label="Show price publicly"
                          />
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="submit"
                          disabled={isSavingEditor}
                          className="flex h-[42px] flex-1 items-center justify-center gap-2 rounded-[10px] bg-[#067134] text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a] disabled:opacity-60"
                        >
                          {isSavingEditor ? "Saving..." : "Save Changes"}
                          <ArrowRight size={14} strokeWidth={2.3} />
                        </button>
                        {selectedProduct.variants.length > 1 && (
                          <button
                            type="button"
                            disabled={isMutatingVariant}
                            onClick={handleDeleteSelectedVariant}
                            title="Delete selected variant"
                            className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-[10px] border border-[#f2d0d0] text-[#b42318] hover:bg-[#fef2f2]"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* TAB 2: PRODUCT PHOTOS */}
              {editorTab === "photos" && (
                <div className="mt-4 space-y-3">
                  <div className="grid grid-cols-2 gap-2.5">
                    {selectedProduct.images.map((img) => (
                      <div
                        key={img.id}
                        className="relative overflow-hidden rounded-[12px] border border-[#e6ede8] bg-[#f6faf7]"
                      >
                        <img
                          src={resolveMediaUrl(img.image_url) ?? ""}
                          alt={selectedProduct.name}
                          className="h-28 w-full object-cover"
                        />
                        {img.is_primary && (
                          <span className="absolute left-1.5 top-1.5 rounded bg-[#067134] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                            Primary
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isUploadingPhoto}
                          onClick={() => handleDeletePhoto(img.id)}
                          className="absolute right-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#b42318]"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>

                  {selectedProduct.images.length === 0 && (
                    <p className="rounded-[12px] border border-dashed border-[#dce4de] py-6 text-center text-[12.5px] text-[#5c6860]">
                      No photos uploaded yet.
                    </p>
                  )}

                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-[#067134] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#055c2a]">
                    <ImagePlus size={15} />
                    {isUploadingPhoto ? "Uploading..." : "Upload Product Photo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={isUploadingPhoto}
                      onChange={handleUploadPhoto}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* TAB 3: PRODUCT DETAILS */}
              {editorTab === "details" && (
                <form
                  onSubmit={handleSaveProductDetails}
                  className="mt-4 space-y-3"
                >
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                      Product Name
                    </label>
                    <input
                      type="text"
                      required
                      value={draftProdName}
                      onChange={(e) => setDraftProdName(e.target.value)}
                      className="h-[40px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] outline-none focus:border-[#067134]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                      Brand
                    </label>
                    <input
                      type="text"
                      value={draftProdBrand}
                      onChange={(e) => setDraftProdBrand(e.target.value)}
                      className="h-[40px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] outline-none focus:border-[#067134]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                      Shop Category
                    </label>
                    <select
                      value={draftProdCategoryId}
                      onChange={(e) => setDraftProdCategoryId(e.target.value)}
                      className="h-[40px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px] outline-none focus:border-[#067134]"
                    >
                      <option value="">Uncategorized</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                      Description
                    </label>
                    <textarea
                      rows={3}
                      value={draftProdDesc}
                      onChange={(e) => setDraftProdDesc(e.target.value)}
                      className="w-full rounded-[10px] border border-[#dce4de] p-2.5 text-[13px] outline-none focus:border-[#067134]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isSavingEditor}
                    className="flex h-[42px] w-full items-center justify-center rounded-[10px] bg-[#067134] text-[13.5px] font-semibold text-white hover:bg-[#055c2a] disabled:opacity-60"
                  >
                    {isSavingEditor ? "Saving..." : "Save Product Details"}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="rounded-[18px] border border-dashed border-[#dce4de] bg-white p-6 text-center text-[13px] text-[#5c6860]">
              Add a product to manage its variants, pricing, and photos here.
            </div>
          )}

          {/* YOUR SHOP CATEGORIES QUICK PANEL (Replaces Shared Catalogue) */}
          <div className="rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-bold tracking-[-0.015em] text-[#0d1410]">
                  Your Shop Categories
                </h2>
                <p className="mt-0.5 text-[12px] text-[#5c6860]">
                  Organize your menu—no admin approval needed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(true)}
                className="text-[12.5px] font-semibold text-[#067134] hover:underline"
              >
                Manage
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="mt-3 flex gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="e.g. Kurtis, Denim, Snacks"
                className="h-[38px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13px] outline-none focus:border-[#067134]"
              />
              <button
                type="submit"
                disabled={isCategoryBusy || !newCategoryName.trim()}
                className="shrink-0 rounded-[10px] bg-[#067134] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#055c2a] disabled:opacity-50"
              >
                Add
              </button>
            </form>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {categories.length === 0 ? (
                <p className="text-[12px] text-[#66736b]">
                  No categories yet. Add your first category above.
                </p>
              ) : (
                categories.slice(0, 8).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(cat.id);
                      setCurrentPage(1);
                    }}
                    className={`rounded-full border px-2.5 py-1 text-[12px] font-medium transition ${
                      categoryFilter === cat.id
                        ? "border-[#067134] bg-[#eef8f1] text-[#067134]"
                        : "border-[#dce4de] bg-[#f8fbf9] text-[#2c3830] hover:border-[#067134]"
                    }`}
                  >
                    {cat.name} ({cat.product_count})
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ==================== ADD NEW PRODUCT MODAL ==================== */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="max-h-[90vh] w-full max-w-[660px] overflow-y-auto rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[18px] font-bold text-[#0d1410]">
                  Add New Product
                </h3>
                <p className="text-[12.5px] text-[#5c6860]">
                  Add single-price items or multi-variant products (S/M/L/XL, colors, packs)
                </p>
              </div>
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

            <form onSubmit={handleCreateProduct} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]">
                    Product Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g., Oversized Cotton Hoodie"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[13.5px] outline-none focus:border-[#067134]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]">
                    Shop Category
                  </label>
                  <select
                    value={newCategoryId}
                    onChange={(e) => setNewCategoryId(e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px] outline-none focus:border-[#067134]"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]">
                    Brand (Optional)
                  </label>
                  <input
                    type="text"
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="e.g., LocalCraft"
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[13.5px] outline-none focus:border-[#067134]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]">
                    Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Fabric, weight, key features..."
                    className="h-[42px] w-full rounded-[10px] border border-[#dce4de] px-3.5 text-[13.5px] outline-none focus:border-[#067134]"
                  />
                </div>
              </div>

              {/* Simple vs Variants Toggle */}
              <div className="rounded-[14px] border border-[#e6ede8] bg-[#f8fbf9] p-3.5">
                <div className="mb-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setNewMode("simple")}
                    className={`rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${
                      newMode === "simple"
                        ? "bg-[#067134] text-white"
                        : "border border-[#dce4de] bg-white text-[#2c3830]"
                    }`}
                  >
                    Single Price Product
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMode("variants")}
                    className={`rounded-lg px-3 py-1.5 text-[12.5px] font-semibold transition ${
                      newMode === "variants"
                        ? "bg-[#067134] text-white"
                        : "border border-[#dce4de] bg-white text-[#2c3830]"
                    }`}
                  >
                    Variations (S, M, L, XL / Colors / Packs)
                  </button>
                </div>

                {newMode === "simple" ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                        Selling (₹) *
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={newSellingPrice}
                        onChange={(e) => setNewSellingPrice(e.target.value)}
                        placeholder="599"
                        className="h-[40px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                        MRP (₹)
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={newMrp}
                        onChange={(e) => setNewMrp(e.target.value)}
                        placeholder="799"
                        className="h-[40px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                        Cost (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newCostPrice}
                        onChange={(e) => setNewCostPrice(e.target.value)}
                        placeholder="420"
                        className="h-[40px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[12px] font-semibold text-[#1c2620]">
                        Opening Stock
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={newInitialStock}
                        onChange={(e) => setNewInitialStock(e.target.value)}
                        className="h-[40px] w-full rounded-[10px] border border-[#dce4de] bg-white px-3 text-[13.5px]"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={genSizes}
                        onChange={(e) => setGenSizes(e.target.value)}
                        placeholder="Sizes: S, M, L, XL (or 500g, 1kg)"
                        className="h-[38px] rounded-lg border border-[#dce4de] bg-white px-3 text-[12.5px]"
                      />
                      <input
                        type="text"
                        value={genColors}
                        onChange={(e) => setGenColors(e.target.value)}
                        placeholder="Colors (optional): Black, White"
                        className="h-[38px] rounded-lg border border-[#dce4de] bg-white px-3 text-[12.5px]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <input
                        type="number"
                        min={0}
                        value={genPrice}
                        onChange={(e) => setGenPrice(e.target.value)}
                        placeholder="Base Price ₹"
                        className="h-[36px] rounded-lg border border-[#dce4de] bg-white px-2.5 text-[12.5px]"
                      />
                      <input
                        type="number"
                        min={0}
                        value={genMrp}
                        onChange={(e) => setGenMrp(e.target.value)}
                        placeholder="Base MRP ₹"
                        className="h-[36px] rounded-lg border border-[#dce4de] bg-white px-2.5 text-[12.5px]"
                      />
                      <input
                        type="number"
                        min={0}
                        value={genCost}
                        onChange={(e) => setGenCost(e.target.value)}
                        placeholder="Base Cost ₹"
                        className="h-[36px] rounded-lg border border-[#dce4de] bg-white px-2.5 text-[12.5px]"
                      />
                      <input
                        type="number"
                        min={0}
                        value={genStock}
                        onChange={(e) => setGenStock(e.target.value)}
                        placeholder="Stock each"
                        className="h-[36px] rounded-lg border border-[#dce4de] bg-white px-2.5 text-[12.5px]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={handleGenerateVariantMatrix}
                        className="rounded-lg bg-[#0d1410] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-[#1f2c24]"
                      >
                        Generate Variants
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setVariantDrafts((prev) => [
                            ...prev,
                            {
                              tempId: makeTempId(),
                              variant_label: "",
                              size: "",
                              color: "",
                              price: genPrice,
                              mrp: genMrp,
                              cost: genCost,
                              initial_stock: genStock || "0",
                            },
                          ])
                        }
                        className="rounded-lg border border-[#dce4de] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1c2620]"
                      >
                        + Add Row
                      </button>
                    </div>

                    {variantDrafts.length > 0 && (
                      <div className="max-h-[200px] overflow-auto rounded-lg border border-[#dce4de] bg-white">
                        <table className="w-full text-left text-[12px]">
                          <thead className="bg-[#f4f8f5] text-[#556259]">
                            <tr>
                              <th className="px-2 py-1.5">Variant *</th>
                              <th className="px-2 py-1.5">Price ₹ *</th>
                              <th className="px-2 py-1.5">MRP</th>
                              <th className="px-2 py-1.5">Stock</th>
                              <th className="px-2 py-1.5"></th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#edf1ee]">
                            {variantDrafts.map((row) => (
                              <tr key={row.tempId}>
                                <td className="p-1.5">
                                  <input
                                    type="text"
                                    value={row.variant_label}
                                    onChange={(e) =>
                                      setVariantDrafts((prev) =>
                                        prev.map((r) =>
                                          r.tempId === row.tempId
                                            ? {
                                                ...r,
                                                variant_label: e.target.value,
                                              }
                                            : r,
                                        ),
                                      )
                                    }
                                    className="w-full rounded border border-[#dce4de] px-2 py-1"
                                  />
                                </td>
                                <td className="p-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={row.price}
                                    onChange={(e) =>
                                      setVariantDrafts((prev) =>
                                        prev.map((r) =>
                                          r.tempId === row.tempId
                                            ? { ...r, price: e.target.value }
                                            : r,
                                        ),
                                      )
                                    }
                                    className="w-20 rounded border border-[#dce4de] px-2 py-1"
                                  />
                                </td>
                                <td className="p-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={row.mrp}
                                    onChange={(e) =>
                                      setVariantDrafts((prev) =>
                                        prev.map((r) =>
                                          r.tempId === row.tempId
                                            ? { ...r, mrp: e.target.value }
                                            : r,
                                        ),
                                      )
                                    }
                                    className="w-20 rounded border border-[#dce4de] px-2 py-1"
                                  />
                                </td>
                                <td className="p-1.5">
                                  <input
                                    type="number"
                                    min={0}
                                    value={row.initial_stock}
                                    onChange={(e) =>
                                      setVariantDrafts((prev) =>
                                        prev.map((r) =>
                                          r.tempId === row.tempId
                                            ? {
                                                ...r,
                                                initial_stock: e.target.value,
                                              }
                                            : r,
                                        ),
                                      )
                                    }
                                    className="w-16 rounded border border-[#dce4de] px-2 py-1"
                                  />
                                </td>
                                <td className="p-1.5 text-right">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVariantDrafts((prev) =>
                                        prev.filter(
                                          (r) => r.tempId !== row.tempId,
                                        ),
                                      )
                                    }
                                    className="text-[#b42318] hover:underline"
                                  >
                                    Remove
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Photo Upload */}
              <div>
                <label className="mb-1 block text-[12.5px] font-semibold text-[#1c2620]">
                  Product Photos (JPG / PNG / WebP)
                </label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) =>
                    setNewFiles(e.target.files ? Array.from(e.target.files) : [])
                  }
                  className="block w-full text-[12.5px] text-[#556259] file:mr-3 file:rounded-lg file:border-0 file:bg-[#e9f6ec] file:px-3 py-1 file:py-1.5 file:font-semibold file:text-[#067134] hover:file:bg-[#d8f0de]"
                />
                {newFiles.length > 0 && (
                  <p className="mt-1 text-[12px] text-[#5c6860]">
                    {newFiles.length} image(s) selected.
                  </p>
                )}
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
                  className="rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a] disabled:opacity-60"
                >
                  {isCreatingProduct ? "Creating..." : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MANAGE CATEGORIES MODAL ==================== */}
      {categoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[480px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[18px] font-bold text-[#0d1410]">
                  Manage Shop Categories
                </h3>
                <p className="text-[12.5px] text-[#5c6860]">
                  Create, rename, or remove sections in your shop menu
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCategoryModalOpen(false)}
                aria-label="Close categories modal"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCategory} className="mt-4 flex gap-2">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="New category name (e.g. Winter Wear)"
                className="h-[40px] w-full rounded-[10px] border border-[#dce4de] px-3 text-[13.5px] outline-none focus:border-[#067134]"
              />
              <button
                type="submit"
                disabled={isCategoryBusy || !newCategoryName.trim()}
                className="shrink-0 rounded-[10px] bg-[#067134] px-4 text-[13px] font-semibold text-white hover:bg-[#055c2a] disabled:opacity-50"
              >
                Add
              </button>
            </form>

            <div className="mt-4 max-h-[300px] divide-y divide-[#edf1ee] overflow-y-auto">
              {categories.length === 0 ? (
                <p className="py-8 text-center text-[13px] text-[#5c6860]">
                  No categories created yet.
                </p>
              ) : (
                categories.map((cat) => (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    {editingCatId === cat.id ? (
                      <div className="flex flex-1 items-center gap-2">
                        <input
                          type="text"
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          className="h-[34px] flex-1 rounded-lg border border-[#067134] px-2.5 text-[13px]"
                        />
                        <button
                          type="button"
                          onClick={() => handleRenameCategory(cat.id)}
                          className="rounded-lg bg-[#067134] px-3 py-1.5 text-[12px] font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatId(null)}
                          className="text-[12px] text-[#556259]"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <div>
                          <p className="text-[13.5px] font-semibold text-[#0d1410]">
                            {cat.name}
                          </p>
                          <p className="text-[11.5px] text-[#66736b]">
                            {cat.product_count} product(s)
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                            }}
                            className="rounded-lg border border-[#dce4de] px-2.5 py-1 text-[12px] font-semibold text-[#1c2620] hover:border-[#067134]"
                          >
                            Rename
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(cat)}
                            className="rounded-lg border border-[#f2d0d0] px-2.5 py-1 text-[12px] font-semibold text-[#b42318] hover:bg-[#fef2f2]"
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}