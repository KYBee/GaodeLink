import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CategoryTabs from "@/components/CategoryTabs";
import PlaceListClient from "@/components/PlaceListClient";
import SiteHeader from "@/components/SiteHeader";
import { CATEGORIES, REGION_LABELS, REGIONS } from "@/lib/constants";
import { getPlacesByRegionCategory, getPublishedRegionCategoryPairs } from "@/lib/data";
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
  const regionLabel =
    REGION_LABELS[region] ??
    REGIONS.find((item) => item.id === region)?.label_ko ??
    region;

  return (
    <main className="grid-overlay">
      <SiteHeader />
      <section className="container space-y-8 py-12">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
            {current?.label_zh}
          </p>
          <h1 className="font-[var(--font-display)] text-3xl font-semibold">
            {regionLabel} {current?.label_ko ?? category}
          </h1>
          <p className="text-sm text-[color:var(--muted)]">
            {places.length}개 장소
          </p>
        </div>

        <CategoryTabs active={category} region={region} />

        <PlaceListClient places={places} />
      </section>
    </main>
  );
}
