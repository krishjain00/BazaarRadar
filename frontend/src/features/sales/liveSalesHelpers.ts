import type { SaleRecordOut } from "@/lib/api/sales";
import type {
  ChartPeriod,
  PaymentMode,
  RevenueChartPoint,
  SaleEntry,
  TopSellingProduct,
} from "./types";

export interface SalesTotals {
  revenue: number;
  salesCount: number;
  todayCount: number;
  upiCount: number;
  cashCount: number;
  unitsSold: number;
  grossProfit: number;
}

export const ZERO_SALES_TOTALS: SalesTotals = {
  revenue: 0,
  salesCount: 0,
  todayCount: 0,
  upiCount: 0,
  cashCount: 0,
  unitsSold: 0,
  grossProfit: 0,
};

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatSaleDate(
  iso: string,
  now: Date,
): { isToday: boolean; timeLabel: string } {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return { isToday: false, timeLabel: "Recently" };
  }

  if (isSameCalendarDay(d, now)) {
    return {
      isToday: true,
      timeLabel: d.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }),
    };
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameCalendarDay(d, yesterday)) {
    return { isToday: false, timeLabel: "Yesterday" };
  }

  return {
    isToday: false,
    timeLabel: d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
    }),
  };
}

function createEmptyChartData(
  now: Date,
): Record<ChartPeriod, RevenueChartPoint[]> {
  const days7: RevenueChartPoint[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days7.push({
      label: d.toLocaleDateString("en-IN", { weekday: "short" }),
      fullLabel: d.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "short",
      }),
      upiRevenue: 0,
      cashRevenue: 0,
    });
  }

  const weeks4: RevenueChartPoint[] = [];
  for (let i = 3; i >= 0; i -= 1) {
    const end = new Date(now);
    end.setDate(now.getDate() - i * 7);
    const start = new Date(end);
    start.setDate(end.getDate() - 6);
    const fmt = (dt: Date) =>
      dt.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    weeks4.push({
      label: `Wk ${4 - i}`,
      fullLabel: `${fmt(start)} – ${fmt(end)}`,
      upiRevenue: 0,
      cashRevenue: 0,
    });
  }

  const months3: RevenueChartPoint[] = [];
  for (let i = 2; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months3.push({
      label: d.toLocaleDateString("en-IN", { month: "short" }),
      fullLabel: d.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric",
      }),
      upiRevenue: 0,
      cashRevenue: 0,
    });
  }

  return { "7D": days7, "30D": weeks4, "90D": months3 };
}

export function buildLiveSalesView(
  records: SaleRecordOut[],
  costByVariant: Record<string, number>,
): {
  ledger: SaleEntry[];
  baseTotals: SalesTotals;
  chartData: Record<ChartPeriod, RevenueChartPoint[]>;
  topProducts: TopSellingProduct[];
} {
  const now = new Date();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const msPerDay = 86_400_000;

  const totals: SalesTotals = { ...ZERO_SALES_TOTALS };
  const chartData = createEmptyChartData(now);
  const topMap: Record<string, TopSellingProduct> = {};

  const ledger: SaleEntry[] = records.map((rec) => {
    const qty = Math.max(0, Number(rec.quantity_sold ?? 0));
    const unitPrice = Math.round(Number(rec.unit_selling_price ?? 0));
    const totalAmount = Math.round(Number(rec.line_total ?? qty * unitPrice));
    const costPrice =
      costByVariant[rec.variant_id] ?? Math.round(unitPrice * 0.8);
    const paymentMode: PaymentMode =
      rec.payment_method?.toUpperCase() === "UPI" ? "UPI" : "Cash";
    const { isToday, timeLabel } = formatSaleDate(rec.sold_at, now);
    const productName =
      rec.product_name ?? `Item ${rec.variant_id.slice(0, 6)}`;
    const brand = rec.brand ?? "Local Store";

    totals.revenue += totalAmount;
    totals.salesCount += 1;
    if (isToday) totals.todayCount += 1;
    if (paymentMode === "UPI") totals.upiCount += 1;
    else totals.cashCount += 1;
    totals.unitsSold += qty;
    totals.grossProfit += Math.max(
      0,
      Math.round((unitPrice - costPrice) * qty),
    );

    const existingTop = topMap[rec.variant_id];
    if (existingTop) {
      existingTop.unitsSold += qty;
      existingTop.revenue += totalAmount;
    } else {
      topMap[rec.variant_id] = {
        productId: rec.variant_id,
        name: productName,
        unitsSold: qty,
        revenue: totalAmount,
      };
    }

    const soldDate = new Date(rec.sold_at);
    if (!Number.isNaN(soldDate.getTime())) {
      const soldDayStart = new Date(
        soldDate.getFullYear(),
        soldDate.getMonth(),
        soldDate.getDate(),
      );
      const daysAgo = Math.floor(
        (todayStart.getTime() - soldDayStart.getTime()) / msPerDay,
      );

      if (daysAgo >= 0 && daysAgo < 7) {
        const pt = chartData["7D"][6 - daysAgo];
        if (paymentMode === "UPI") pt.upiRevenue += totalAmount;
        else pt.cashRevenue += totalAmount;
      }

      if (daysAgo >= 0 && daysAgo < 28) {
        const weekIdx = 3 - Math.floor(daysAgo / 7);
        const pt = chartData["30D"][weekIdx];
        if (paymentMode === "UPI") pt.upiRevenue += totalAmount;
        else pt.cashRevenue += totalAmount;
      }

      const monthsAgo =
        (now.getFullYear() - soldDate.getFullYear()) * 12 +
        (now.getMonth() - soldDate.getMonth());
      if (monthsAgo >= 0 && monthsAgo < 3) {
        const pt = chartData["90D"][2 - monthsAgo];
        if (paymentMode === "UPI") pt.upiRevenue += totalAmount;
        else pt.cashRevenue += totalAmount;
      }
    }

    return {
      id: rec.id,
      productId: rec.variant_id,
      productName,
      brand,
      category: "Staples & Grains",
      quantity: qty,
      unitPrice,
      costPrice,
      totalAmount,
      paymentMode,
      timeLabel,
      isToday,
    };
  });

  const topProducts = Object.values(topMap)
    .sort((a, b) => b.unitsSold - a.unitsSold)
    .slice(0, 4);

  return { ledger, baseTotals: totals, chartData, topProducts };
}