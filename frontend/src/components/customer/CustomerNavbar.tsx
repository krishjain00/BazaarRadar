"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LogOut, Menu, User } from "lucide-react";

import StorefrontLogo from "@/components/common/StorefrontLogo";
import {
  clearAuthSession,
  getAuthSession,
  subscribeAuthChange,
  type AuthSession,
} from "@/lib/auth/session";

function formatShortName(email?: string): string {
  if (!email) return "Account";
  const prefix = email.split("@")[0].replace(/[._-]+/g, " ").trim();
  if (!prefix) return "Account";
  const firstWord = prefix.split(/\s+/)[0];
  return firstWord.charAt(0).toUpperCase() + firstWord.slice(1);
}

export default function CustomerNavbar() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const searchType = searchParams.get("type");

  const [session, setSession] = useState<AuthSession | null>(null);

  useEffect(() => {
    const sync = () => setSession(getAuthSession());
    sync();
    return subscribeAuthChange(sync);
  }, []);

  const handleLogout = () => {
    clearAuthSession();
    router.push("/");
    router.refresh();
  };

  const isExploreActive =
    (pathname === "/search" && searchType !== "shops") ||
    pathname.startsWith("/products") ||
    pathname.startsWith("/categories");

  const isShopsActive =
    (pathname === "/search" && searchType === "shops") ||
    pathname.startsWith("/shops");

  const isCustomer = session?.accountType === "customer";
  const isShopkeeper = session?.accountType === "shopkeeper";
  const isAdmin = session?.accountType === "admin";

  const dashboardHref = isAdmin ? "/admin/dashboard" : "/shopkeeper/dashboard";
  const dashboardLabel = isAdmin ? "Admin Dashboard" : "Shop Dashboard";

  return (
    <header className="sticky top-0 z-50 border-b border-[#edf1ee] bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1140px] items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <StorefrontLogo size={34} />
          <span className="text-[21px] font-extrabold tracking-[-0.03em] text-[#0d1410]">
            Bazaar<span className="text-[#067134]">Radar</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-9 md:flex">
          <Link
            href="/search"
            className={`text-[14px] transition ${
              isExploreActive
                ? "font-semibold text-[#067134]"
                : "font-medium text-[#1c2620] hover:text-[#067134]"
            }`}
          >
            Explore
          </Link>
          <Link
            href="/search?type=shops"
            className={`text-[14px] transition ${
              isShopsActive
                ? "font-semibold text-[#067134]"
                : "font-medium text-[#1c2620] hover:text-[#067134]"
            }`}
          >
            Nearby Shops
          </Link>
          {!isCustomer && (
            <Link
              href="/#shopkeepers"
              className="text-[14px] font-medium text-[#1c2620] transition hover:text-[#067134]"
            >
              For Shopkeepers
            </Link>
          )}
          <Link
            href="/#about"
            className="text-[14px] font-medium text-[#1c2620] transition hover:text-[#067134]"
          >
            About
          </Link>
        </nav>

        <div className="hidden items-center gap-3.5 sm:flex">
          {session ? (
            <>
              {(isShopkeeper || isAdmin) && (
                <Link
                  href={dashboardHref}
                  className="rounded-lg border border-[#cfe3d5] bg-[#eff8f1] px-4 py-2 text-[13.5px] font-semibold text-[#067134] transition hover:bg-[#e1f3e6]"
                >
                  {dashboardLabel}
                </Link>
              )}

              {isCustomer && (
                <div className="inline-flex items-center gap-2 rounded-full border border-[#e3ece6] bg-[#f7fbf8] px-3.5 py-1.5 text-[13.5px] font-semibold text-[#17251d]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#e3f5e8] text-[#067134]">
                    <User size={13} strokeWidth={2.3} />
                  </span>
                  <span>{formatShortName(session.email)}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13.5px] font-medium text-[#4b574f] transition hover:bg-[#f4f7f5] hover:text-[#101813]"
              >
                <LogOut size={15} />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-[14px] font-medium text-[#1c2620] transition hover:text-[#067134]"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-[#067134] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        <details className="relative sm:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-center rounded-lg border border-[#e6ece8] p-2 text-[#101813]">
            <Menu size={20} />
          </summary>

          <nav className="absolute right-0 top-12 flex w-56 flex-col gap-1 rounded-xl border border-[#e6ece8] bg-white p-2.5 shadow-xl">
            <Link
              href="/search"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                isExploreActive
                  ? "bg-[#edf7f0] text-[#067134]"
                  : "hover:bg-[#edf7f0]"
              }`}
            >
              Explore
            </Link>
            <Link
              href="/search?type=shops"
              className={`rounded-lg px-3 py-2 text-sm font-medium ${
                isShopsActive
                  ? "bg-[#edf7f0] text-[#067134]"
                  : "hover:bg-[#edf7f0]"
              }`}
            >
              Nearby Shops
            </Link>
            {!isCustomer && (
              <Link
                href="/#shopkeepers"
                className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-[#edf7f0]"
              >
                For Shopkeepers
              </Link>
            )}
            <Link
              href="/#about"
              className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-[#edf7f0]"
            >
              About
            </Link>
            <div className="my-1 border-t border-[#edf1ee]" />
            {session ? (
              <>
                {(isShopkeeper || isAdmin) && (
                  <Link
                    href={dashboardHref}
                    className="rounded-lg bg-[#edf7f0] px-3 py-2 text-sm font-semibold text-[#067134]"
                  >
                    {dashboardLabel}
                  </Link>
                )}
                {isCustomer && (
                  <div className="px-3 py-1.5 text-xs font-semibold text-[#4b574f]">
                    Signed in as {formatShortName(session.email)}
                  </div>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium text-[#4b574f] hover:bg-[#f4f7f5]"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-[#edf7f0]"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="rounded-lg bg-[#067134] px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Get started
                </Link>
              </>
            )}
          </nav>
        </details>
      </div>
    </header>
  );
}