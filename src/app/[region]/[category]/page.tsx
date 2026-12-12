import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CategoryTabs from "@/components/CategoryTabs";
import PlaceListClient from "@/components/PlaceListClient";
import SiteHeader from "@/components/SiteHeader";
import { CATEGORIES, REGION_LABELS, REGIONS } from "@/lib/constants";
import { categoryTabs, countByCategory, resolveRegion } from "@/lib/cityOverview";
import {
  getPlacesByRegionCategory,
  getPublishedPlacesByRegion,
  getPublishedRegionCategoryPairs,
} from "@/lib/data";
import {
  buildPageMetadata,
  categoryDescription,
  categoryPath,
  categoryTitle,
} from "@/lib/seo";
import type { CategoryId, RegionId } from "@/lib/types";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getPublishedRegionCategoryPairs().map((item) => ({
    region: item.region,
    category: item.category,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string; category: string }>;
}): Promise<Metadata> {
  const { region: rawRegion, category: rawCategory } = await params;
  const region = rawRegion as RegionId;
  const category = rawCategory as CategoryId;
  const places = getPlacesByRegionCategory(region, category);
  if (places.length === 0) return {};
  const regionLabel =
    REGION_LABELS[region] ??
    REGIONS.find((item) => item.id === region)?.label_ko ??
    region;
  return buildPageMetadata({
    title: categoryTitle(regionLabel, category),
    description: categoryDescription(
      regionLabel,
      category,
      places.map((place) => place.name_ko)
    ),
    path: categoryPath(region, category),
  });
}

// 장소 목록: 제목 + 분류 탭 + 카드. PC는 제목과 탭이 한 줄, 카드 세 칸.
export default async function CategoryPage({
  params,
}: {
  params: Promise<{ region: string; category: string }>;
}) {
  const { region: rawRegion, category: rawCategory } = await params;
  const region = rawRegion as RegionId;
  const category = rawCategory as CategoryId;

  const places = getPlacesByRegionCategory(region, category);
  if (places.length === 0) {
    notFound();
  }

  const current = CATEGORIES.find((item) => item.id === category);
  const regionInfo = resolveRegion(region);
  const regionLabel = REGION_LABELS[region] ?? regionInfo.label_ko;
  const tabs = categoryTabs(countByCategory(getPublishedPlacesByRegion(region)));

  return (
    <main className="grid-overlay min-h-screen">
      <SiteHeader back={{ href: `/${region}`, label: regionLabel }} />
      <section className="container flex flex-col gap-3.5 pb-12 pt-3.5 md:gap-6 md:pb-14 md:pt-9">
        <div className="flex flex-col gap-3.5 md:flex-row md:flex-wrap md:items-center md:justify-between md:gap-4">
          <div className="flex items-baseline gap-2.5 md:gap-3.5">
            <h1 className="text-[26px] font-black tracking-tight md:text-4xl">
              {regionLabel} {current?.label_ko ?? category}
            </h1>
            <span lang="zh-CN" className="zh text-lg font-bold text-[color:var(--muted)] md:text-[26px]">
              {regionInfo.label_zh}
            </span>
          </div>
          <CategoryTabs region={region} tabs={tabs} active={category} />
        </div>

        <PlaceListClient places={places} />

        <p className="hidden text-sm text-[color:var(--muted)] md:block">
          PC에서 &quot;지도 열기&quot;를 누르면 폰으로 넘기는 QR이 떠요.
        </p>
      </section>
    </main>
  );
}
