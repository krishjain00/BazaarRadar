import type { ReactNode } from "react";
import Link from "next/link";

import StorefrontLogo from "@/components/common/StorefrontLogo";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f7fbf8] text-[#101813]">
      {/* Minimal Auth Top Bar */}
      <header className="border-b border-[#e8efe9] bg-white">
        <div className="mx-auto flex h-[68px] max-w-[1140px] items-center px-5 sm:px-8">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <StorefrontLogo size={32} />
            <span className="text-[20px] font-extrabold tracking-[-0.03em] text-[#0d1410]">
              Bazaar<span className="text-[#067134]">Radar</span>
            </span>
          </Link>
        </div>
      </header>

      {/* Centered Auth Content */}
      <main className="flex flex-1 items-start justify-center px-5 py-10 sm:py-12">
        <div className="w-full max-w-[460px]">{children}</div>
      </main>
    </div>
  );
}