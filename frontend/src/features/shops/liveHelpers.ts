import type {
  InventoryResponse,
  InventoryUpsertPayload,
} from "@/lib/api/inventory";

export type RetailCategory =
  | "Staples & Grains"
  | "Dairy & Breakfast"
  | "Beverages"
  | "Snacks & Sweets"
  | "Personal Care"
  | "Household Needs";

export function mapCategoryToUi(name?: string | null): RetailCategory {
  const lower = (name ?? "").toLowerCase();
  if (
    lower.includes("dairy") ||
    lower.includes("milk") ||
    lower.includes("breakfast")
  ) {
    return "Dairy & Breakfast";
  }
  if (
    lower.includes("beverage") ||
    lower.includes("tea") ||
    lower.includes("coffee") ||
    lower.includes("drink")
  ) {
    return "Beverages";
  }
  if (
    lower.includes("snack") ||
    lower.includes("sweet") ||
    lower.includes("biscuit") ||
    lower.includes("namkeen")
  ) {
    return "Snacks & Sweets";
  }
  if (
    lower.includes("personal") ||
    lower.includes("care") ||
    lower.includes("beauty") ||
    lower.includes("hygiene")
  ) {
    return "Personal Care";
  }
  if (
    lower.includes("household") ||
    lower.includes("clean") ||
    lower.includes("home")
  ) {
    return "Household Needs";
  }
  return "Staples & Grains";
}

export function inferBaseUnit(productName: string): string {
  const text = productName.toLowerCase();
  if (/\d+\s*kg\b|\bkg\b/.test(text)) return "kg";
  if (/\d+\s*(g|gm|gms)\b|\bgram/.test(text)) return "g";
  if (/\d+\s*(l|ltr|litre|liter)\b/.test(text)) return "l";
  if (/\d+\s*ml\b/.test(text)) return "ml";
  if (/\bpack\b|\bpkt\b/.test(text)) return "pack";
  return "unit";
}

export function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Recently";

  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60_000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;

  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;

  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return "Yesterday";
  if (diffDay < 7) return `${diffDay}d ago`;

  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function toOptionalNumber(
  val: number | string | null | undefined,
): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export function buildUpsertFromRaw(
  raw: InventoryResponse,
  overrides: Partial<InventoryUpsertPayload> = {},
): InventoryUpsertPayload {
  const baseSelling = toOptionalNumber(raw.selling_price) ?? 0;
  const nextSelling =
    overrides.selling_price !== undefined && overrides.selling_price !== null
      ? Number(overrides.selling_price)
      : baseSelling;

  const baseStock = toOptionalNumber(raw.stock_quantity) ?? 0;
  const nextStock =
    overrides.stock_quantity !== undefined
      ? Number(overrides.stock_quantity)
      : baseStock;

  return {
    shop_id: overrides.shop_id ?? raw.shop_id,
    variant_id: overrides.variant_id ?? raw.variant_id,
    stock_quantity: Math.max(0, nextStock),
    selling_price: Math.max(0, nextSelling),
    purchase_price:
      overrides.purchase_price !== undefined
        ? overrides.purchase_price
        : toOptionalNumber(raw.purchase_price),
    minimum_stock:
      overrides.minimum_stock !== undefined
        ? overrides.minimum_stock
        : toOptionalNumber(raw.minimum_stock),
    minimum_order_quantity:
      overrides.minimum_order_quantity !== undefined
        ? overrides.minimum_order_quantity
        : toOptionalNumber(raw.minimum_order_quantity),
    lead_time_days:
      overrides.lead_time_days !== undefined
        ? overrides.lead_time_days
        : raw.lead_time_days,
    is_public: overrides.is_public ?? raw.is_public,
    price_is_public: overrides.price_is_public ?? raw.price_is_public,
    stock_status_is_public:
      overrides.stock_status_is_public ?? raw.stock_status_is_public,
    note: overrides.note ?? null,
  };
}