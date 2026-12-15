"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Home,
  LogOut,
  Menu,
  Search,
  Users,
  X,
} from "lucide-react";

import StorefrontLogo from "@/components/common/StorefrontLogo";
import { ADMIN_DATE_RANGE_LABELS } from "@/features/admin/mockData";
import type { AdminDateRange } from "@/features/admin/types";
import {
  clearAuthSession,
  getAuthSession,
  subscribeAuthChange,
  type AuthSession,
} from "@/lib/auth/session";

interface AdminWorkspaceContextValue {
  session: AuthSession | null;
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  dateRange: AdminDateRange;
  setDateRange: (value: AdminDateRange) => void;
  pendingApprovalsCount: number;
  setPendingApprovalsCount: React.Dispatch<React.SetStateAction<number>>;
  catalogueCount: number;
  setCatalogueCount: React.Dispatch<React.SetStateAction<number>>;
  reportedIssuesCount: number;
}

const AdminWorkspaceContext =
  createContext<AdminWorkspaceContextValue | null>(null);

export function useAdminWorkspace() {
  const ctx = useContext(AdminWorkspaceContext);
  if (!ctx) {
    throw new Error("useAdminWorkspace must be used inside AdminShell");
  }
  return ctx;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const [authChecked, setAuthChecked] = useState(false);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<AdminDateRange>("30d");
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(6);
  const [catalogueCount, setCatalogueCount] = useState(148);
  const [reportedIssuesCount] = useState(3);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      const current = getAuthSession();
      setSession(current);
      setAuthChecked(true);

      if (!current) {
        router.replace(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }

      if (current.role !== "ADMIN") {
        router.replace(
          current.accountType === "shopkeeper"
            ? "/shopkeeper/dashboard"
            : "/search",
        );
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
    if (!session?.email) return "Admin User";
    const prefix = session.email.split("@")[0].replace(/[._-]+/g, " ").trim();
    if (!prefix) return "Admin User";
    return prefix.replace(/\b\w/g, (ch) => ch.toUpperCase());
  }, [session?.email]);

  const navItems = [
    {
      label: "Platform Overview",
      href: "/admin/dashboard",
      icon: Home,
      active: pathname === "/admin/dashboard",
    },
    {
      label: "Shop Approvals",
      href: "/admin/dashboard#approvals",
      icon: CheckCircle2,
      active: false,
      countBadge: pendingApprovalsCount,
      badgeTone: "neutral" as const,
    },
    {
      label: "Shared Catalogue",
      href: "/admin/dashboard#catalogue",
      icon: BookOpen,
      active: false,
      countBadge: catalogueCount,
      badgeTone: "neutral" as const,
    },
    {
      label: "Users & Accounts",
      href: "/admin/dashboard#localities",
      icon: Users,
      active: false,
    },
    {
      label: "Reported Issues",
      href: "/admin/dashboard#health",
      icon: AlertTriangle,
      active: false,
      countBadge: reportedIssuesCount,
      badgeTone: "danger" as const,
    },
    {
      label: "System Health",
      href: "/admin/dashboard#health",
      icon: Activity,
      active: false,
    },
  ];

  const contextValue = useMemo(
    () => ({
      session,
      searchQuery,
      setSearchQuery,
      dateRange,
      setDateRange,
      pendingApprovalsCount,
      setPendingApprovalsCount,
      catalogueCount,
      setCatalogueCount,
      reportedIssuesCount,
    }),
    [
      session,
      searchQuery,
      dateRange,
      pendingApprovalsCount,
      catalogueCount,
      reportedIssuesCount,
    ],
  );

  if (!authChecked || !session || session.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7faf8]">
        <div className="flex flex-col items-center gap-3 text-center">
          <StorefrontLogo size={40} />
          <p className="text-[14px] font-medium text-[#4b574f]">
            Verifying Admin Console access...
          </p>
        </div>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      {/* Brand + Admin Console Badge */}
      <div className="border-b border-[#edf1ee] px-5 py-4">
        <Link href="/" className="flex items-center gap-2.5">
          <StorefrontLogo size={34} />
          <div className="min-w-0">
            <span className="block text-[19px] font-extrabold leading-none tracking-[-0.03em] text-[#0d1410]">
              Bazaar<span className="text-[#067134]">Radar</span>
            </span>
            <span className="mt-1.5 inline-block rounded-full bg-[#e9f6ec] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#067134]">
              Admin Console
            </span>
          </div>
        </Link>
      </div>

      {/* Platform Status Card */}
      <div className="px-4 pt-4">
        <div className="rounded-[14px] border border-[#e6ede8] bg-[#fafcfa] p-3.5">
          <p className="text-[14px] font-bold text-[#0d1410]">
            BazaarRadar Platform
          </p>
          <p className="mt-0.5 text-[12px] text-[#5c6860]">
            Jaipur Region • Live
          </p>

          <div className="mt-2.5 flex items-center gap-1.5 text-[11.5px] font-semibold text-[#067134]">
            <span className="h-2 w-2 rounded-full bg-[#19a853]" />
            <span>All systems operational</span>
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
                  ? "bg-[#e9f6ec] font-semibold text-[#067134] shadow-[inset_3px_0_0_0_#067134]"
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
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    item.badgeTone === "danger"
                      ? "bg-[#fde8e8] text-[#b42318]"
                      : "bg-[#edf1ee] text-[#39453e]"
                  }`}
                >
                  {item.countBadge}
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
              Platform Admin
            </p>
            <p className="text-[11.5px] text-[#5c6860]">Status: Admin</p>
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
    <AdminWorkspaceContext.Provider value={contextValue}>
      <div className="flex min-h-screen bg-[#f7faf8] text-[#101813]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[256px] shrink-0 border-r border-[#e8eeea] lg:block">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer */}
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
                    Admin Dashboard / Platform Overview
                  </h1>
                </div>
              </div>

              {/* Search Input */}
              <div className="order-3 flex w-full items-center gap-2 rounded-[10px] border border-[#e2eae4] bg-[#fafcfa] px-3 py-2 focus-within:border-[#067134] focus-within:bg-white md:order-2 md:w-[290px] lg:w-[320px]">
                <Search size={16} className="shrink-0 text-[#66736b]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search shops, users, or catalogue SKUs..."
                  className="w-full min-w-0 bg-transparent text-[13px] text-[#101813] outline-none placeholder:text-[#7a877f]"
                />
              </div>

              {/* Right Controls */}
              <div className="order-2 flex items-center gap-2.5 md:order-3">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e3f5e8] px-3 py-1.5 text-[12.5px] font-semibold text-[#067134]">
                  <span className="h-2 w-2 rounded-full bg-[#19a853]" />
                  <span>System healthy</span>
                </span>

                <div className="relative hidden sm:block">
                  <Calendar
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#4b574f]"
                  />
                  <select
                    value={dateRange}
                    onChange={(e) =>
                      setDateRange(e.target.value as AdminDateRange)
                    }
                    aria-label="Select date range"
                    className="cursor-pointer appearance-none rounded-[10px] border border-[#dce4de] bg-white py-1.5 pl-8 pr-7 text-[12.5px] font-medium text-[#1c2620] outline-none focus:border-[#067134]"
                  >
                    {(
                      Object.keys(ADMIN_DATE_RANGE_LABELS) as AdminDateRange[]
                    ).map((key) => (
                      <option key={key} value={key}>
                        {ADMIN_DATE_RANGE_LABELS[key]}
                      </option>
                    ))}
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
                    aria-label="Admin notifications"
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#e3eae5] bg-white text-[#2c3830] transition hover:bg-[#f4f8f5]"
                  >
                    <Bell size={16} />
                    {pendingApprovalsCount > 0 && (
                      <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#067134]" />
                    )}
                  </button>

                  {notificationsOpen && (
                    <div className="absolute right-0 top-11 z-40 w-72 rounded-xl border border-[#e3eae5] bg-white p-3.5 shadow-xl">
                      <div className="flex items-center justify-between border-b border-[#edf1ee] pb-2">
                        <span className="text-[13px] font-bold text-[#0d1410]">
                          Platform Alerts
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
                          • {pendingApprovalsCount} new shops awaiting
                          verification.
                        </li>
                        <li>
                          • {reportedIssuesCount} reported listing issues need
                          review.
                        </li>
                        <li>• PostGIS geo-search latency healthy at 18 ms.</li>
                      </ul>
                    </div>
                  )}
                </div>

                {/* Admin User Chip */}
                <div className="hidden items-center gap-2.5 pl-1 xl:flex">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e9f6ec] text-[11.5px] font-bold text-[#067134]">
                    {getInitials(displayName)}
                  </div>
                  <div className="leading-tight">
                    <p className="text-[12.5px] font-bold text-[#0d1410]">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-[#66736b]">Platform Admin</p>
                  </div>
                </div>
              </div>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 p-4 sm:p-6 lg:p-7">{children}</main>
        </div>
      </div>
    </AdminWorkspaceContext.Provider>
  );
}