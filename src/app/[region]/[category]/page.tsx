import { notFound } from "next/navigation";
import CategoryTabs from "@/components/CategoryTabs";
import PlaceListClient from "@/components/PlaceListClient";
import { CATEGORIES, CATEGORY_LABELS, REGION_LABELS, REGIONS } from "@/lib/constants";
import { getPlacesByRegionCategory } from "@/lib/data";
import type { CategoryId, RegionId } from "@/lib/types";

export const dynamic = "force-static";

export function generateStaticParams() {
  return REGIONS.flatMap((region) =>
    CATEGORIES.map((category) => ({
      region: region.id,
      category: category.id,
    }))
  );
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ region: string; category: string }>;
}) {
  const { region: rawRegion, category: rawCategory } = await params;
  const region = rawRegion as RegionId;
  const category = rawCategory as CategoryId;

  if (!REGIONS.find((item) => item.id === region)) {
    notFound();
  }
  if (!CATEGORY_LABELS[category]) {
    notFound();
  }

  const places = getPlacesByRegionCategory(region, category);
  const current = CATEGORIES.find((item) => item.id === category);

  return (
    <main className="grid-overlay">
      <section className="container space-y-8 py-12">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
            {current?.label_zh}
          </p>
          <h1 className="font-[var(--font-display)] text-3xl font-semibold">
            {REGION_LABELS[region]} {current?.label_ko}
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
