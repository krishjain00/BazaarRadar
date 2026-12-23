import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Box,
  ChevronDown,
  Layers,
  MapPin,
  Menu,
  Search,
  ShoppingCart,
  Store,
  Users,
} from "lucide-react";

const customerSteps = [
  { number: "01", text: "Search nearby products" },
  { number: "02", text: "Compare prices and availability" },
  { number: "03", text: "Find the shop and contact them" },
];

const shopkeeperSteps = [
  { number: "01", text: "Set up your shop and products" },
  { number: "02", text: "Explore local product trends" },
  { number: "03", text: "Use suggestions to plan stock" },
];

const features = [
  {
    icon: Search,
    title: "Nearby product discovery",
    description:
      "Search for products and find them at local shops near you.",
  },
  {
    icon: BarChart3,
    title: "Local demand insights",
    description:
      "See what products are trending in your area and category.",
  },
  {
    icon: Layers,
    title: "Relevant product suggestions",
    description:
      "Get data-driven suggestions on what to stock for higher demand.",
  },
  {
    icon: Box,
    title: "Inventory-aware planning",
    description:
      "Make better stocking decisions based on demand and your current inventory.",
  },
];

const areas = [
  "Malviya Nagar",
  "Vaishali Nagar",
  "Mansarovar",
  "C-Scheme",
  "Raja Park",
  "Tonk Road",
];

export default function HomePage() {
  return (
    <main className="overflow-x-clip bg-white text-[#101813]">

      {/* HERO */}
      <section className="bg-[radial-gradient(ellipse_85%_60%_at_50%_0%,_#f1faf3_0%,_#f9fcfa_55%,_#ffffff_100%)] pb-16 pt-12 sm:pb-20 sm:pt-14">
        <div className="mx-auto max-w-[1140px] px-5 sm:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#e8f6ec] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.11em]">
              <span className="text-[#067134]">LOCAL DISCOVERY</span>
              <span className="text-[#067134]">•</span>
              <span className="text-[#141d17]">RETAIL INTELLIGENCE</span>
            </div>

            <h1 className="text-[40px] font-extrabold leading-[1.08] tracking-[-0.035em] text-[#0c130f] sm:text-[54px] lg:text-[60px]">
              Discover local products.
              <span className="mt-1 block text-[#067134]">
                Grow your shop.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-[600px] text-[16px] leading-[1.6] text-[#39453e] sm:text-[18px]">
              Compare products and prices from nearby shops — or use local
              demand insights to make smarter stocking decisions.
            </p>
          </div>

          {/* ROLE CARDS */}
          <div className="mx-auto mt-11 grid max-w-[880px] gap-6 md:grid-cols-2">
            {/* Customer Card */}
            <div className="flex flex-col rounded-[20px] border border-[#dceee1] bg-[#e9f6ec] p-8 sm:p-9">
              <ShoppingCart
                size={34}
                strokeWidth={1.8}
                className="text-[#067134]"
              />

              <h2 className="mt-5 text-[24px] font-extrabold tracking-[-0.025em] text-[#0d1410]">
                I&apos;m a customer
              </h2>

              <p className="mt-2.5 max-w-[320px] text-[15px] leading-[1.55] text-[#334038]">
                Find products nearby, compare prices and discover local shops.
              </p>

              <Link
                href="/search"
                className="mt-7 inline-flex w-fit items-center gap-2.5 rounded-[10px] bg-[#067134] px-6 py-3 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
              >
                Explore products
                <ArrowRight size={16} strokeWidth={2.2} />
              </Link>
            </div>

            {/* Shopkeeper Card */}
            <div
              id="shopkeepers"
              className="flex flex-col rounded-[20px] border border-[#72b58b] bg-white p-8 sm:p-9"
            >
              <Store
                size={34}
                strokeWidth={1.8}
                className="text-[#067134]"
              />

              <h2 className="mt-5 text-[24px] font-extrabold tracking-[-0.025em] text-[#0d1410]">
                I&apos;m a shopkeeper
              </h2>

              <p className="mt-2.5 max-w-[330px] text-[15px] leading-[1.55] text-[#334038]">
                Discover local demand, get product suggestions and manage your
                shop.
              </p>

              <Link
                href="/register?role=shopkeeper"
                className="mt-7 inline-flex w-fit items-center gap-2.5 rounded-[10px] border border-[#4a9a69] bg-white px-6 py-3 text-[14px] font-semibold text-[#067134] transition hover:bg-[#f2faf5]"
              >
                Explore shop tools
                <ArrowRight size={16} strokeWidth={2.2} />
              </Link>
            </div>
          </div>

          {/* SEARCH BAR */}
          <form
            action="/search"
            method="GET"
            className="mx-auto mt-7 flex max-w-[880px] flex-col gap-3 rounded-[20px] border border-[#e7eee9] bg-white p-2.5 shadow-[0_12px_36px_rgba(12,62,32,0.07)] sm:flex-row sm:items-center sm:p-3"
          >
            <div className="flex flex-1 flex-col divide-y divide-[#e8eeea] rounded-xl border border-[#e6ece8] bg-white sm:flex-row sm:items-center sm:divide-x sm:divide-y-0 sm:rounded-full">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 px-4 py-2.5">
                <Search
                  size={18}
                  className="shrink-0 text-[#66736b]"
                  strokeWidth={2}
                />
                <input
                  type="search"
                  name="q"
                  placeholder="Search products, brands or categories"
                  className="w-full min-w-0 bg-transparent text-[14px] text-[#101813] outline-none placeholder:text-[#6f7b73]"
                />
              </div>

              <div className="relative flex items-center gap-2 px-4 py-2.5 sm:w-[225px]">
                <MapPin
                  size={17}
                  className="shrink-0 text-[#067134]"
                  strokeWidth={2}
                />
                <select
                  name="area"
                  defaultValue=""
                  aria-label="Choose your area"
                  className="w-full cursor-pointer appearance-none bg-transparent pr-6 text-[14px] text-[#28342d] outline-none"
                >
                  <option value="">Choose your area</option>
                  {areas.map((area) => (
                    <option key={area} value={area}>
                      {area}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute right-4 text-[#4f5c54]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="h-[46px] shrink-0 rounded-[10px] bg-[#067134] px-8 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
            >
              Search
            </button>
          </form>
        </div>
      </section>

      {/* HOW BAZAARRADAR WORKS */}
      <section id="how-it-works" className="bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[1040px] px-5 sm:px-8">
          <div className="text-center">
            <h2 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#0c130f] sm:text-[36px]">
              How BazaarRadar works
            </h2>
            <p className="mt-2.5 text-[15px] text-[#4b574f] sm:text-[16px]">
              One platform, two useful experiences.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {/* For customers */}
            <div className="rounded-[20px] bg-[#eff8f1] p-7 sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <Users
                  size={28}
                  strokeWidth={1.8}
                  className="text-[#067134]"
                />
                <h3 className="text-[20px] font-bold tracking-[-0.02em] text-[#0d1410]">
                  For customers
                </h3>
              </div>

              <div className="divide-y divide-[#deece2]">
                {customerSteps.map((step) => (
                  <div
                    key={step.number}
                    className="flex items-center gap-4 py-3.5 first:pt-1 last:pb-1"
                  >
                    <span className="flex h-8 w-9 shrink-0 items-center justify-center rounded-lg bg-[#daf0e0] text-[13px] font-bold text-[#067134]">
                      {step.number}
                    </span>
                    <p className="text-[15px] font-medium text-[#1b2620]">
                      {step.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* For shopkeepers */}
            <div className="rounded-[20px] bg-[#fbf6ec] p-7 sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <Store
                  size={28}
                  strokeWidth={1.8}
                  className="text-[#067134]"
                />
                <h3 className="text-[20px] font-bold tracking-[-0.02em] text-[#0d1410]">
                  For shopkeepers
                </h3>
              </div>

              <div className="divide-y divide-[#efe6d6]">
                {shopkeeperSteps.map((step) => (
                  <div
                    key={step.number}
                    className="flex items-center gap-4 py-3.5 first:pt-1 last:pb-1"
                  >
                    <span className="flex h-8 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f2ead1] text-[13px] font-bold text-[#0b6a33]">
                      {step.number}
                    </span>
                    <p className="text-[15px] font-medium text-[#1b2620]">
                      {step.text}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BUILT FOR LOCAL RETAIL */}
      <section id="about" className="bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[1040px] px-5 sm:px-8">
          <div className="text-center">
            <h2 className="text-[30px] font-extrabold tracking-[-0.03em] text-[#0c130f] sm:text-[36px]">
              Built for local retail
            </h2>
            <p className="mt-2.5 text-[15px] text-[#4b574f] sm:text-[16px]">
              Tools for easier shopping and smarter shop management.
            </p>
          </div>

          <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-[#e7ece9]">
            {features.map((feature, index) => {
              const Icon = feature.icon;

              return (
                <div
                  key={feature.title}
                  className={`flex flex-col ${
                    index === 0
                      ? "lg:pr-7"
                      : index === features.length - 1
                        ? "lg:pl-7"
                        : "lg:px-7"
                  }`}
                >
                  <Icon
                    size={28}
                    strokeWidth={1.8}
                    className="text-[#067134]"
                  />

                  <h3 className="mt-4 text-[17px] font-bold leading-[1.3] tracking-[-0.015em] text-[#0d1410]">
                    {feature.title}
                  </h3>

                  <p className="mt-2.5 text-[14px] leading-[1.55] text-[#4b574f]">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* BOTTOM CTA */}
      <section className="bg-white pb-14 pt-6 sm:pb-16">
        <div className="mx-auto max-w-[1040px] px-5 sm:px-8">
          <div className="rounded-[24px] bg-[#edf7ef] px-6 py-11 text-center sm:px-12 sm:py-12">
            <h2 className="mx-auto max-w-2xl text-[26px] font-extrabold tracking-[-0.03em] text-[#0c130f] sm:text-[32px]">
              Make local shopping and retail decisions simpler.
            </h2>

            <div className="mt-7 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <Link
                href="/search"
                className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] bg-[#067134] px-7 py-3 text-[14px] font-semibold text-white transition hover:bg-[#055c2a] sm:w-auto"
              >
                Explore products
                <ArrowRight size={16} strokeWidth={2.2} />
              </Link>

              <Link
                href="/register?role=shopkeeper"
                className="inline-flex w-full items-center justify-center gap-2 rounded-[10px] border border-[#4a9a69] bg-white px-7 py-3 text-[14px] font-semibold text-[#067134] transition hover:bg-[#f4fbf6] sm:w-auto"
              >
                For shopkeepers
                <ArrowRight size={16} strokeWidth={2.2} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}