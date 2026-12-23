import Link from "next/link";
import StorefrontLogo from "@/components/common/StorefrontLogo";

export default function CustomerFooter() {
  return (
    <footer id="contact" className="border-t border-[#edf1ee] bg-white">
      <div className="mx-auto flex max-w-[1140px] flex-col items-center justify-between gap-6 px-5 py-7 sm:flex-row sm:px-8">
        <div className="flex items-center gap-7">
          <Link href="/" className="flex shrink-0 items-center gap-2">
            <StorefrontLogo size={30} />
            <span className="text-[19px] font-extrabold tracking-[-0.03em] text-[#0d1410]">
              Bazaar<span className="text-[#067134]">Radar</span>
            </span>
          </Link>
          <span className="hidden h-5 w-px bg-[#e3e8e5] sm:block" />
        </div>

        <nav className="flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[13.5px] font-medium text-[#1c2620] sm:flex-1 sm:justify-around">
          <Link href="/search" className="transition hover:text-[#067134]">
            Explore
          </Link>
          <Link
            href="/search?type=shops"
            className="transition hover:text-[#067134]"
          >
            Nearby shops
          </Link>
          <Link href="/#shopkeepers" className="transition hover:text-[#067134]">
            For shopkeepers
          </Link>
          <Link href="/#about" className="transition hover:text-[#067134]">
            About
          </Link>
          <Link href="/#contact" className="transition hover:text-[#067134]">
            Contact
          </Link>
        </nav>
      </div>
    </footer>
  );
}