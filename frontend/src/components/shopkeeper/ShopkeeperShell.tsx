"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  Calendar,
  ChevronDown,
  ExternalLink,
  LayoutGrid,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  Tag,
  TrendingUp,
  X,
} from "lucide-react";

import StorefrontLogo from "@/components/common/StorefrontLogo";
import {
  DATE_RANGE_LABELS,
  DEMO_SHOP,
} from "@/features/shops/dashboardMockData";
import type { DateRangeOption } from "@/features/shops/dashboardTypes";
import { getMyShops, type MyShopResponse } from "@/lib/api/shops";
import {
  clearAuthSession,
  getAuthSession,
  subscribeAuthChange,
  type AuthSession,
} from "@/lib/auth/session";

interface ShopkeeperWorkspaceContextValue {
  session: AuthSession | null;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  isStoreOpen: boolean;
  setIsStoreOpen: (value: boolean) => void;
  dateRange: DateRangeOption;
  setDateRange: (value: DateRangeOption) => void;
  listedProductsCount: number;
  setListedProductsCount: React.Dispatch<React.SetStateAction<number>>;
  pendingInquiriesCount: number;
  setPendingInquiriesCount: React.Dispatch<React.SetStateAction<number>>;
  shops: MyShopResponse[];
  activeShop: MyShopResponse | null;
  setActiveShopId: (shopId: string) => void;
  shopsLoaded: boolean;
  refreshShops: () => Promise<void>;
}

const ShopkeeperWorkspaceContext =
  createContext<ShopkeeperWorkspaceContextValue | null>(null);

export function useShopkeeperWorkspace() {
  const ctx = useContext(ShopkeeperWorkspaceContext);
  if (!ctx) {
    throw new Error(
      "useShopkeeperWorkspace must be used inside ShopkeeperShell",
    );
  }
  return ctx;
}

const PAGE_TITLES: Record<string, string> = {
  "/shopkeeper/dashboard": "Dashboard / Store Overview",
  "/shopkeeper/inventory": "Inventory / Stock",
  "/shopkeeper/products": "Products & Pricing",
  "/shopkeeper/recommendations": "Local Demand & Trends",
  "/shopkeeper/sales": "Sales & Analytics",
  "/shopkeeper/settings": "Shop Settings",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function ShopkeeperShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isStoreOpen, setIsStoreOpen] = useState(true);
  const [dateRange, setDateRange] = useState<DateRangeOption>("30d");
  const [listedProductsCount, setListedProductsCount] = useState(42);
  const [pendingInquiriesCount, setPendingInquiriesCount] = useState(4);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [shops, setShops] = useState<MyShopResponse[]>([]);
  const [activeShopId, setActiveShopId] = useState<string | null>(null);
  const [shopsLoaded, setShopsLoaded] = useState(false);

  const refreshShops = useCallback(async () => {
    try {
      const list = await getMyShops();
      setShops(list);
      setActiveShopId((prev) =>
        prev && list.some((s) => s.id === prev) ? prev : (list[0]?.id ?? null),
      );
    } catch {
      // Backend unreachable hone par preview fallback active rahega
    } finally {
      setShopsLoaded(true);
    }
  }, []);

  const accessToken = session?.accessToken;
  const accountType = session?.accountType;

  useEffect(() => {
    if (!accessToken || accountType === "customer") return;
    void refreshShops();
  }, [accessToken, accountType, refreshShops]);

  const activeShop = useMemo(
    () => shops.find((s) => s.id === activeShopId) ?? shops[0] ?? null,
    [shops, activeShopId],
  );

  useEffect(() => {
    const syncAuth = () => {
      const current = getAuthSession();
      setSession(current);
      setAuthChecked(true);

      if (!current) {
        router.replace(
          `/login?role=shopkeeper&next=${encodeURIComponent(pathname)}`,
        );
        return;
      }

      if (current.accountType === "customer") {
        router.replace("/search");
      }
    };

    syncAuth();
    return subscribeAuthChange(syncAuth);
  }, [pathname, router]);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/login");
    router.refresh();
  };

  const displayName = useMemo(() => {
    if (!session?.email) return DEMO_SHOP.ownerName;
    const prefix = session.email.split("@")[0].replace(/[._-]+/g, " ").trim();
    if (!prefix) return DEMO_SHOP.ownerName;
    return prefix.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }, [session?.email]);

  const shopDisplayName = activeShop?.name ?? DEMO_SHOP.name;
  const shopDisplayLocality = activeShop
    ? `${activeShop.address_line}, ${activeShop.city}`
    : DEMO_SHOP.locality;
  const storefrontHref = `/shops/${activeShop?.id ?? DEMO_SHOP.id}`;

  const pageTitle = PAGE_TITLES[pathname] ?? "Dashboard / Store Overview";

  const navItems = [
    {
      label: "Dashboard / Overview",
      href: "/shopkeeper/dashboard",
      icon: LayoutGrid,
      active: pathname === "/shopkeeper/dashboard",
    },
    {
      label: "Inventory / Stock",
      href: "/shopkeeper/inventory",
      icon: Package,
      active: pathname === "/shopkeeper/inventory",
    },
    {
      label: "Products & Pricing",
      href: "/shopkeeper/products",
      icon: Tag,
      active: pathname === "/shopkeeper/products",
      countBadge: listedProductsCount,
    },
    {
      label: "Local Demand & Trends",
      href: "/shopkeeper/recommendations",
      icon: TrendingUp,
      active: pathname === "/shopkeeper/recommendations",
      pillBadge: "New",
    },
    {
      label: "Customer Inquiries",
      href: "/shopkeeper/dashboard#inquiries",
      icon: MessageSquare,
      active: false,
      countBadge: pendingInquiriesCount > 0 ? pendingInquiriesCount : undefined,
    },
    {
      label: "Sales & Analytics",
      href: "/shopkeeper/sales",
      icon: BarChart3,
      active: pathname === "/shopkeeper/sales",
    },
    {
      label: "Shop Settings",
      href: "/shopkeeper/settings",
      icon: Settings,
      active: pathname === "/shopkeeper/settings",
    },
  ];

  const contextValue = useMemo(
    () => ({
      session,
      searchQuery,
      setSearchQuery,
      isStoreOpen,
      setIsStoreOpen,
      dateRange,
      setDateRange,
      listedProductsCount,
      setListedProductsCount,
      pendingInquiriesCount,
      setPendingInquiriesCount,
      shops,
      activeShop,
      setActiveShopId,
      shopsLoaded,
      refreshShops,
    }),
    [
      session,
      searchQuery,
      isStoreOpen,
      dateRange,
      listedProductsCount,
      pendingInquiriesCount,
      shops,
      activeShop,
      shopsLoaded,
      refreshShops,
    ],
  );

  if (!authChecked || !session || session.accountType === "customer") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7faf8]">
        <div className="flex flex-col items-center gap-3 text-center">
          <StorefrontLogo size={40} />
          <p className="text-[14px] font-medium text-[#4b574f]">
            Loading Shopkeeper Center...
          </p>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand + Badge */}
      <div className="border-b border-[#edf1ee] px-5 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <StorefrontLogo size={34} />
          <div className="min-w-0">
            <span className="block text-[19px] font-extrabold leading-none tracking-[-0.03em] text-[#0d1410]">
              Bazaar<span className="text-[#067134]">Radar</span>
            </span>
            <span className="mt-1.5 inline-block rounded-full bg-[#e9f6ec] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#067134]">
              Shopkeeper Center
            </span>
          </div>
        </Link>
      </div>

      {/* Store Card */}
      <div className="px-4 pt-4">
        <div className="rounded-[14px] border border-[#e6ede8] bg-[#fafcfa] p-3.5">
          <p className="text-[14px] font-bold text-[#0d1410]">
            {shopDisplayName}
          </p>
          <p className="mt-0.5 text-[12px] text-[#5c6860]">
            {shopDisplayLocality}
          </p>

          <div className="mt-2 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#067134]">
            <span
              className={`h-2 w-2 rounded-full ${
                isStoreOpen ? "bg-[#19a853]" : "bg-[#b0bab3]"
              }`}
            />
            <span>
              {isStoreOpen ? "Live on BazaarRadar" : "Temporarily closed"}
            </span>
          </div>

          <div className="mt-3 border-t border-[#e8eeea] pt-2.5">
            <Link
              href={storefrontHref}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#334038] transition hover:text-[#067134]"
            >
              View public storefront
              <ExternalLink size={12} />
            </Link>
          </div>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-3">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              onClick={() => setMobileMenuOpen(false)}
              className={`flex items-center justify-between rounded-[10px] px-3 py-2.5 text-[13.5px] transition ${
                item.active
                  ? "bg-[#e9f6ec] font-semibold text-[#067134]"
                  : "font-medium text-[#2c3830] hover:bg-[#f4f8f5] hover:text-[#067134]"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  size={17}
                  strokeWidth={item.active ? 2.1 : 1.8}
                  className={item.active ? "text-[#067134]" : "text-[#556259]"}
                />
                <span>{item.label}</span>
              </span>

              {item.countBadge !== undefined && (
                <span className="rounded-full bg-[#edf1ee] px-2 py-0.5 text-[11px] font-semibold text-[#39453e]">
                  {item.countBadge}
                </span>
              )}

              {item.pillBadge && (
                <span className="rounded-full bg-[#dff4e5] px-2 py-0.5 text-[10.5px] font-semibold text-[#067134]">
                  {item.pillBadge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="border-t border-[#edf1ee] p-4">
        <div className="flex items-center gap-3 rounded-[12px] border border-[#e8eeea] bg-[#fafcfa] p-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#067134] text-[12.5px] font-bold text-white">
            {getInitials(displayName)}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-bold text-[#0d1410]">
              {displayName}
            </p>
            <p className="text-[11.5px] text-[#5c6860]">Owner</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-2.5 flex w-full items-center gap-2 rounded-[10px] border border-[#e3eae5] bg-white px-3.5 py-2 text-[13px] font-medium text-[#2c3830] transition hover:border-[#cddad0] hover:bg-[#f6faf7]"
        >
          <LogOut size={15} className="text-[#556259]" />
          <span>Log out</span>
        </button>
      </div>
    </div>
  );

  return (
    <ShopkeeperWorkspaceContext.Provider value={contextValue}>
      <div className="flex min-h-screen bg-[#f7faf8] text-[#101813]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[256px] shrink-0 border-r border-[#e8eeea] lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Overlay */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/30 backdrop-blur-[1px]"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative z-10 h-full w-[268px] max-w-[85vw] border-r border-[#e8eeea] bg-white shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close sidebar"
                className="absolute right-3 top-4 rounded-lg p-1.5 text-[#556259] hover:bg-[#f4f8f5]"
              >
                <X size={18} />
              </button>
              {sidebarContent}
            </aside>
          </div>
        )}

        {/* Right Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header className="sticky top-0 z-30 border-b border-[#e8eeea] bg-white/95 backdrop-blur">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-7">
              {/* Left Title + Mobile Menu */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open menu"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e3eae5] text-[#1c2620] lg:hidden"
                >
                  <Menu size={18} />
                </button>
                <div>
                  <p className="text-[11.5px] font-medium text-[#66736b]">
                    Welcome
                  </p>
                  <h1 className="text-[16.5px] font-extrabold leading-tight tracking-[-0.02em] text-[#0d1410] sm:text-[18px]">
                    {pageTitle}
                  </h1>
                </div>
              </div>

              {/* Center Search */}
              <div className="order-3 flex w-full items-center gap-2 rounded-[10px] border border-[#e2eae4] bg-[#fafcfa] px-3 py-2 focus-within:border-[#067134] focus-within:bg-white md:order-2 md:w-[300px] lg:w-[330px]">
                <Search size={16} className="shrink-0 text-[#66736b]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products, inquiries, or trends..."
                  className="w-full min-w-0 bg-transparent text-[13px] text-[#101813] outline-none placeholder:text-[#7a877f]"
                />
              </div>

              {/* Right Controls */}
              <div className="order-2 flex items-center gap-2.5 md:order-3">
                {/* Store Open Status Toggle */}
                <button
                  type="button"
                  onClick={() => setIsStoreOpen((prev) => !prev)}
                  title="Click to toggle store open status"
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12.5px] font-semibold transition ${
                    isStoreOpen
                      ? "bg-[#e3f5e8] text-[#067134] hover:bg-[#d5eedc]"
                      : "bg-[#f1f3f2] text-[#556259] hover:bg-[#e5e9e6]"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      isStoreOpen ? "bg-[#19a853]" : "bg-[#8d9991]"
                    }`}
                  />
                  <span>{isStoreOpen ? "Store open" : "Store closed"}</span>
                </button>

                {/* Date Range Selector */}
                <div className="relative hidden sm:block">
                  <Calendar
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#4b574f]"
                  />
                  <select
                    value={dateRange}
                    onChange={(e) =>
                      setDateRange(e.target.value as DateRangeOption)
                    }
                    aria-label="Select date range"
                    className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-8 pr-7 text-[12.5px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
                  >
                    {(Object.keys(DATE_RANGE_LABELS) as DateRangeOption[]).map(
                      (key) => (
                        <option key={key} value={key}>
                          {DATE_RANGE_LABELS[key]}
                        </option>
                      ),
                    )}
                  </select>
                  <ChevronDown
                    size={14}
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#556259]"
                  />
                </div>

                {/* Notifications */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotificationsOpen((prev) => !prev)}
                    aria-label="Notifications"
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#e3eae5] bg-white text-[#2c3830] transition hover:bg-[#f4f8f5]"
                  >
                    <Bell size={16} />
                    {pendingInquiriesCount > 0 && (
                      <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#067134]" />
                    )}
                  </button>

                  {notificationsOpen && (
                    <div className="absolute right-0 top-11 z-40 w-72 rounded-xl border border-[#e3eae5] bg-white p-3.5 shadow-xl">
                      <div className="flex items-center justify-between border-b border-[#edf1ee] pb-2">
                        <span className="text-[13px] font-bold text-[#0d1410]">
                          Store Alerts
                        </span>
                        <button
                          type="button"
                          onClick={() => setNotificationsOpen(false)}
                          className="text-[11.5px] font-medium text-[#067134]"
                        >
                          Close
                        </button>
                      </div>
                      <ul className="mt-2.5 space-y-2 text-[12.5px] text-[#39453e]">
                        <li>
                          • {pendingInquiriesCount} customer inquiries waiting
                          for your reply.
                        </li>
                        <li>
                          • Fortune Sunflower Oil 1L is currently out of stock.
                        </li>
                        <li>
                          • Demand for Toor Dal rose +18% in Malviya Nagar.
                        </li>
                      </ul>
                    </div>
                  )}
                </div>

                {/* User Chip */}
                <div className="hidden items-center gap-2.5 pl-1 xl:flex">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e9f6ec] text-[11.5px] font-bold text-[#067134]">
                    {getInitials(displayName)}
                  </div>
                  <div className="leading-tight">
                    <p className="text-[12.5px] font-bold text-[#0d1410]">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-[#66736b]">
                      {shopDisplayName}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Main Workspace Page */}
          <main className="flex-1 p-4 sm:p-6 lg:p-7">
            {shopsLoaded && !activeShop && (
              <div className="mx-auto mb-5 flex max-w-[1280px] flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[#f2dca6] bg-[#fff9eb] px-4 py-2.5 text-[13px] text-[#7a4e0c]">
                <span>
                  No shop is linked to your account yet. Showing sample preview
                  data for now.
                </span>
                <Link
                  href="/shopkeeper/settings"
                  className="font-semibold text-[#067134] hover:underline"
                >
                  Open Shop Settings
                </Link>
              </div>
            )}
            {children}
          </main>
        </div>
      </div>
    </ShopkeeperWorkspaceContext.Provider>
  );
}