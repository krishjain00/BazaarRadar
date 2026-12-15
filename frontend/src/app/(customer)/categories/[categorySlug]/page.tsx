import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import CategoryBrowseClient from "@/features/categories/CategoryBrowseClient";
import {
  CATEGORY_LIST,
  getCategoryPageData,
} from "@/features/categories/categoryData";

type CategoryPageProps = {
  params: Promise<{ categorySlug: string }>;
};

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { categorySlug } = await params;
  const data = getCategoryPageData(categorySlug);

  if (!data) {
    return {
      title: "Category Not Found | BazaarRadar",
    };
  }

  return {
    title: `${data.category.name} — Compare Nearby Shop Prices | BazaarRadar`,
    description: data.category.description,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { categorySlug } = await params;
  const data = getCategoryPageData(categorySlug);

  if (!data) {
    return (
      <main className="mx-auto max-w-[1140px] px-5 py-20 text-center sm:px-8">
        <h1 className="text-[26px] font-extrabold text-[#0c130f]">
          Category not found
        </h1>
        <p className="mt-2 text-[14.5px] text-[#556259]">
          Choose one of the available local shopping categories below.
        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          {CATEGORY_LIST.map((cat) => (
            <Link
              key={cat.slug}
              href={`/categories/${cat.slug}`}
              className="rounded-full border border-[#dce4de] bg-white px-4 py-2 text-[13.5px] font-semibold text-[#1c2620] transition hover:border-[#067134] hover:text-[#067134]"
            >
              {cat.name}
            </Link>
          ))}
        </div>

        <Link
          href="/search"
          className="mt-8 inline-flex items-center gap-2 rounded-[10px] bg-[#067134] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:bg-[#055c2a]"
        >
          <ArrowLeft size={16} />
          Back to Explore
        </Link>
      </main>
    );
  }

  return <CategoryBrowseClient data={data} />;
}