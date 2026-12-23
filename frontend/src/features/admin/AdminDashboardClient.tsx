"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  CheckCircle2,
  Download,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  Store,
  Users,
  X,
} from "lucide-react";

import { useAdminWorkspace } from "@/components/admin/AdminShell";
import {
  getAdminOverview,
  getAdminShops,
  updateShopStatus,
  type AdminOverviewOut,
} from "@/lib/api/admin";
import { ApiError } from "@/lib/api/client";
import { isUuid } from "@/lib/api/location";
import {
  INITIAL_LOCALITY_DISTRIBUTION,
  INITIAL_PENDING_SHOPS,
  PLATFORM_KPI_BY_RANGE,
} from "./mockData";
import type { LocalityDistributionItem, PendingShopItem } from "./types";

function inferAreaKey(
  addressLine: string,
  city: string,
): PendingShopItem["areaKey"] {
  const text = `${addressLine} ${city}`.toLowerCase();
  if (text.includes("malviya")) return "Malviya Nagar";
  if (text.includes("mansarovar")) return "Mansarovar";
  if (text.includes("vaishali")) return "Vaishali Nagar";
  return "Tonk Road & Others";
}

export default function AdminDashboardClient() {
  const {
    searchQuery,
    dateRange,
    pendingApprovalsCount,
    setPendingApprovalsCount,
    catalogueCount,
    setCatalogueCount,
  } = useAdminWorkspace();

  const [shops, setShops] = useState<PendingShopItem[]>(INITIAL_PENDING_SHOPS);
  const [localities, setLocalities] = useState<LocalityDistributionItem[]>(
    INITIAL_LOCALITY_DISTRIBUTION,
  );
  const [activeShopsCount, setActiveShopsCount] = useState(128);
  const [liveShopsCount, setLiveShopsCount] = useState(114);

  // Review Modal & Toast
  const [reviewShop, setReviewShop] = useState<PendingShopItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverviewOut | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      getAdminOverview().catch(() => null),
      getAdminShops().catch(() => null),
    ]).then(([overviewRes, shopList]) => {
      if (cancelled) return;

      if (overviewRes) {
        setOverview(overviewRes);
        setActiveShopsCount(overviewRes.active_shops);
        setLiveShopsCount(overviewRes.total_shops);
        setCatalogueCount(overviewRes.total_products);
      }

      if (shopList && shopList.length > 0) {
        const mapped: PendingShopItem[] = shopList.map((s) => {
          const upper = s.status.toUpperCase();
          const status: PendingShopItem["status"] =
            upper === "PENDING"
              ? "pending"
              : upper === "ACTIVE" || upper === "APPROVED"
                ? "approved"
                : "rejected";

          return {
            id: s.id,
            shopName: s.name,
            ownerName: s.owner_name,
            locality: `${s.city}, ${s.state}`,
            areaKey: inferAreaKey(s.address_line, s.city),
            mode:
              s.participation_mode.toUpperCase() === "INTELLIGENCE"
                ? "Intelligence"
                : "Basic",
            status,
            phone: s.phone,
            address: `${s.address_line}, ${s.city}, ${s.state}`,
            submittedAt: upper === "PENDING" ? "Awaiting review" : "Verified",
            initialCatalogCount: s.inventory_count,
          };
        });

        const order = { pending: 0, approved: 1, rejected: 2 };
        mapped.sort((a, b) => order[a.status] - order[b.status]);

        setShops(mapped);
        setPendingApprovalsCount(
          mapped.filter((s) => s.status === "pending").length,
        );

        const activeMapped = mapped.filter((s) => s.status === "approved");
        if (activeMapped.length > 0) {
          const counts = new Map<PendingShopItem["areaKey"], number>([
            ["Malviya Nagar", 0],
            ["Mansarovar", 0],
            ["Vaishali Nagar", 0],
            ["Tonk Road & Others", 0],
          ]);
          for (const item of activeMapped) {
            counts.set(item.areaKey, (counts.get(item.areaKey) ?? 0) + 1);
          }
          setLocalities(
            Array.from(counts.entries()).map(([locality, shopCount]) => ({
              locality,
              shopCount,
            })),
          );
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [setCatalogueCount, setPendingApprovalsCount]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3000);
  };

  const kpi = PLATFORM_KPI_BY_RANGE[dateRange];
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleShops = useMemo(() => {
    if (!normalizedQuery) return shops;
    return shops.filter(
      (s) =>
        s.shopName.toLowerCase().includes(normalizedQuery) ||
        s.ownerName.toLowerCase().includes(normalizedQuery) ||
        s.locality.toLowerCase().includes(normalizedQuery) ||
        s.mode.toLowerCase().includes(normalizedQuery),
    );
  }, [shops, normalizedQuery]);

  const modeBreakdown = useMemo(() => {
    const intelligence = shops.filter((s) => s.mode === "Intelligence").length;
    const basic = shops.length - intelligence;
    return { intelligence, basic, total: shops.length };
  }, [shops]);

  const maxLocalityCount = Math.max(...localities.map((l) => l.shopCount), 1);

  const handleApproveShop = async (shop: PendingShopItem) => {
    if (shop.status !== "pending") return;

    if (isUuid(shop.id)) {
      try {
        await updateShopStatus(shop.id, "ACTIVE");
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : "Could not approve shop.",
        );
        return;
      }
    }

    setShops((prev) =>
      prev.map((item) =>
        item.id === shop.id ? { ...item, status: "approved" } : item,
      ),
    );
    setActiveShopsCount((c) => c + 1);
    setPendingApprovalsCount((c) => Math.max(0, c - 1));
    setLocalities((prev) =>
      prev.map((loc) =>
        loc.locality === shop.areaKey
          ? { ...loc, shopCount: loc.shopCount + 1 }
          : loc,
      ),
    );
    setReviewShop(null);
    showToast(`${shop.shopName} approved and published on BazaarRadar.`);
  };

  const handleRejectShop = async (shop: PendingShopItem) => {
    if (shop.status !== "pending") return;

    if (isUuid(shop.id)) {
      try {
        await updateShopStatus(shop.id, "REJECTED");
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : "Could not reject shop.",
        );
        return;
      }
    }

    setShops((prev) =>
      prev.map((item) =>
        item.id === shop.id ? { ...item, status: "rejected" } : item,
      ),
    );
    setPendingApprovalsCount((c) => Math.max(0, c - 1));
    setReviewShop(null);
    showToast(`${shop.shopName} marked as rejected.`);
  };

  const handleExportReport = () => {
    const header = "Shop Name,Owner,Locality,Mode,Status,Listed SKUs\n";
    const rows = shops
      .map(
        (s) =>
          `"${s.shopName}","${s.ownerName}","${s.locality}","${s.mode}","${s.status}",${s.initialCatalogCount}`,
      )
      .join("\n");

    const blob = new Blob([header + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "bazaarradar-admin-report.csv";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Platform verification report exported as CSV.");
  };

  return (
    <div className="mx-auto max-w-[1280px] space-y-6">
      {/* Action Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#0d1410] px-4 py-2.5 text-[13px] font-medium text-white shadow-xl">
          <Check size={15} className="text-[#4ade80]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 4 PLATFORM KPI CARDS */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Active Shops */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <Store size={16} className="text-[#067134]" />
              <span>Active Shops</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              {kpi.activeShopsDelta}
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {activeShopsCount} shops
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            {overview
              ? `${overview.total_shops} total registered`
              : `${liveShopsCount} live on platform`}
          </p>
        </div>

        {/* Pending Approvals */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <CheckCircle2 size={16} className="text-[#c88a12]" />
              <span>Pending Approvals</span>
            </div>
            <span className="rounded-md bg-[#fef3d6] px-2 py-0.5 text-[11px] font-semibold text-[#9a6310]">
              Review
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {pendingApprovalsCount} shops
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Awaiting shop verification
          </p>
        </div>

        {/* Merchant Products (Read-Only Stat) */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <Package size={16} className="text-[#067134]" />
              <span>Listed Products</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              Self-managed
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {catalogueCount} items
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Managed directly by shops
          </p>
        </div>

        {/* Platform Users */}
        <div className="rounded-[16px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_10px_rgba(12,62,32,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#2c3830]">
              <Users size={16} className="text-[#067134]" />
              <span>Platform Users</span>
            </div>
            <span className="rounded-md bg-[#e3f5e8] px-2 py-0.5 text-[11px] font-semibold text-[#067134]">
              {kpi.usersDelta}
            </span>
          </div>
          <p className="mt-3 text-[24px] font-extrabold tracking-[-0.025em] text-[#0c130f]">
            {overview
              ? overview.total_users.toLocaleString("en-IN")
              : kpi.usersCount}
          </p>
          <p className="mt-1 text-[12.5px] text-[#5c6860]">
            Customers &amp; Shopkeepers
          </p>
        </div>
      </section>

      {/* MAIN 2-COLUMN WORKSPACE */}
      <section className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN (8 cols): VERIFICATION QUEUE + LOCALITY BREAKDOWN */}
        <div className="space-y-6 lg:col-span-8">
          {/* PENDING SHOP VERIFICATION QUEUE */}
          <div
            id="approvals"
            className="scroll-mt-24 overflow-hidden rounded-[18px] border border-[#e6ede8] bg-white shadow-[0_2px_12px_rgba(12,62,32,0.03)]"
          >
            <div className="px-5 pb-4 pt-5 sm:px-6">
              <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Shop Verification Queue
              </h2>
              <p className="mt-0.5 text-[13px] text-[#5c6860]">
                Review newly registered local shops before publishing to
                BazaarRadar
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[650px] text-left text-[13.5px]">
                <thead>
                  <tr className="border-y border-[#edf1ee] bg-[#f8fbf9] text-[12px] font-semibold text-[#556259]">
                    <th className="px-5 py-3 sm:px-6">Shop Name</th>
                    <th className="px-4 py-3">Locality</th>
                    <th className="px-4 py-3">Mode</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right sm:px-6">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-[#edf1ee]">
                  {visibleShops.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-6 py-10 text-center text-[13.5px] text-[#5c6860]"
                      >
                        No shops match &ldquo;{searchQuery}&rdquo;.
                      </td>
                    </tr>
                  ) : (
                    visibleShops.map((shop) => (
                      <tr
                        key={shop.id}
                        className="transition hover:bg-[#fafcfa]"
                      >
                        <td className="px-5 py-3.5 sm:px-6">
                          <p className="font-semibold text-[#0d1410]">
                            {shop.shopName}
                          </p>
                          <p className="text-[12px] text-[#66736b]">
                            {shop.ownerName}
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-[#2c3830]">
                          {shop.locality}
                        </td>

                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
                              shop.mode === "Intelligence"
                                ? "bg-[#e3f5e8] text-[#067134]"
                                : "bg-[#eff2f0] text-[#4f5c54]"
                            }`}
                          >
                            {shop.mode}
                          </span>
                        </td>

                        <td className="px-4 py-3.5">
                          {shop.status === "pending" && (
                            <span className="inline-flex rounded-full bg-[#fef3d6] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#9a6310]">
                              Pending
                            </span>
                          )}
                          {shop.status === "approved" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#e3f5e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
                              <Check size={11} strokeWidth={2.6} />
                              Approved
                            </span>
                          )}
                          {shop.status === "rejected" && (
                            <span className="inline-flex rounded-full bg-[#fde8e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#b42318]">
                              Rejected
                            </span>
                          )}
                        </td>

                        <td className="px-5 py-3.5 text-right sm:px-6">
                          {shop.status === "pending" ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleApproveShop(shop)}
                                className="rounded-lg bg-[#067134] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition hover:bg-[#055c2a]"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => setReviewShop(shop)}
                                className="rounded-lg border border-[#d6e0d9] bg-white px-3 py-1.5 text-[12.5px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
                              >
                                Review
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setReviewShop(shop)}
                              className="text-[12.5px] font-semibold text-[#556259] hover:text-[#067134] hover:underline"
                            >
                              View details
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

          {/* ACTIVE SHOPS BY LOCALITY */}
          <div
            id="localities"
            className="scroll-mt-24 rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)] sm:p-6"
          >
            <h2 className="text-[17px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Active Shops by Locality (Jaipur)
            </h2>
            <p className="mt-0.5 text-[13px] text-[#5c6860]">
              Distribution of verified shops across major neighborhoods
            </p>

            <div className="mt-5 space-y-4">
              {localities.map((loc) => {
                const widthPct = Math.max(
                  12,
                  Math.round((loc.shopCount / maxLocalityCount) * 100),
                );
                return (
                  <div key={loc.locality}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-[#1c2620]">
                        {loc.locality}
                      </span>
                      <span className="font-bold text-[#0d1410]">
                        {loc.shopCount} shops
                      </span>
                    </div>
                    <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#e6f2ea]">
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

        {/* RIGHT COLUMN (4 cols): MERCHANT AUTONOMY + PLATFORM HEALTH */}
        <div className="space-y-6 lg:col-span-4">
          {/* PARTICIPATION MODE & MERCHANT AUTONOMY */}
          <div
            id="catalogue"
            className="scroll-mt-24 rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck size={18} className="text-[#067134]" />
              <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
                Shop Modes &amp; Autonomy
              </h2>
            </div>
            <p className="mt-1 text-[12.5px] text-[#5c6860]">
              Shopkeepers directly manage their own categories, products,
              variants, and photos with zero admin approval bottleneck.
            </p>

            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between rounded-[10px] bg-[#f7faf8] px-3.5 py-2.5 text-[13px]">
                <span className="font-medium text-[#28342d]">
                  Intelligence Mode Shops
                </span>
                <span className="font-bold text-[#067134]">
                  {modeBreakdown.intelligence}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-[10px] bg-[#f7faf8] px-3.5 py-2.5 text-[13px]">
                <span className="font-medium text-[#28342d]">
                  Basic Mode Shops
                </span>
                <span className="font-bold text-[#0d1410]">
                  {modeBreakdown.basic}
                </span>
              </div>
            </div>
          </div>

          {/* PLATFORM HEALTH & QUICK ACTIONS */}
          <div
            id="health"
            className="scroll-mt-24 rounded-[18px] border border-[#e6ede8] bg-white p-5 shadow-[0_2px_12px_rgba(12,62,32,0.03)]"
          >
            <h2 className="text-[16.5px] font-bold tracking-[-0.015em] text-[#0d1410]">
              Platform Health &amp; Quick Actions
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
              Real-time system health and verification exports
            </p>

            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between rounded-[10px] bg-[#f7faf8] px-3.5 py-2.5 text-[13px]">
                <span className="flex items-center gap-2 font-medium text-[#28342d]">
                  <span className="h-2 w-2 rounded-full bg-[#19a853]" />
                  API Uptime:
                </span>
                <span className="font-bold text-[#0d1410]">99.9%</span>
              </div>

              <div className="flex items-center justify-between rounded-[10px] bg-[#f7faf8] px-3.5 py-2.5 text-[13px]">
                <span className="flex items-center gap-2 font-medium text-[#28342d]">
                  <span className="h-2 w-2 rounded-full bg-[#19a853]" />
                  Geo-Search Latency:
                </span>
                <span className="font-bold text-[#0d1410]">18 ms</span>
              </div>

              <div className="flex items-center justify-between rounded-[10px] bg-[#f7faf8] px-3.5 py-2.5 text-[13px]">
                <span className="flex items-center gap-2 font-medium text-[#28342d]">
                  <span className="h-2 w-2 rounded-full bg-[#19a853]" />
                  Daily Enquiries:
                </span>
                <span className="font-bold text-[#0d1410]">
                  {kpi.dailyEnquiries} today
                </span>
              </div>
            </div>

            <div className="mt-4">
              <button
                type="button"
                onClick={handleExportReport}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#dce4de] bg-white px-3 py-2 text-[12.5px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
              >
                <Download size={14} />
                Export Verification Report
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* SHOP REVIEW MODAL */}
      {reviewShop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-[460px] rounded-[20px] border border-[#e6ede8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-[18px] font-bold text-[#0d1410]">
                  {reviewShop.shopName}
                </h3>
                <p className="mt-0.5 text-[12.5px] text-[#5c6860]">
                  Owner: {reviewShop.ownerName} • Submitted{" "}
                  {reviewShop.submittedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewShop(null)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-3 rounded-[14px] border border-[#edf1ee] bg-[#fafcfa] p-4 text-[13px] text-[#2c3830]">
              <p className="flex items-start gap-2">
                <MapPin size={15} className="mt-0.5 shrink-0 text-[#067134]" />
                <span>{reviewShop.address}</span>
              </p>
              <p className="flex items-center gap-2">
                <Phone size={15} className="shrink-0 text-[#067134]" />
                <span>{reviewShop.phone}</span>
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="rounded-full bg-[#e3f5e8] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#067134]">
                  {reviewShop.mode} Mode
                </span>
                <span className="rounded-full bg-[#eff2f0] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#4f5c54]">
                  {reviewShop.initialCatalogCount} listed SKUs
                </span>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              {reviewShop.status === "pending" ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleRejectShop(reviewShop)}
                    className="rounded-[10px] border border-[#f3c6c6] bg-[#fef2f2] px-4 py-2 text-[13.5px] font-semibold text-[#b42318] transition hover:bg-[#fde2e2]"
                  >
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveShop(reviewShop)}
                    className="rounded-[10px] bg-[#067134] px-5 py-2 text-[13.5px] font-semibold text-white transition hover:bg-[#055c2a]"
                  >
                    Approve Shop
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setReviewShop(null)}
                  className="rounded-[10px] border border-[#dce4de] px-4 py-2 text-[13.5px] font-semibold text-[#2c3830] hover:bg-[#f6faf7]"
                >
                  Close
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}