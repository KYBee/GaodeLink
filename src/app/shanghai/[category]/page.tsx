import { notFound } from "next/navigation";
import CategoryTabs from "@/components/CategoryTabs";
import PlaceListClient from "@/components/PlaceListClient";
import { CATEGORIES, CATEGORY_LABELS, REGION_LABELS } from "@/lib/constants";
import { getPlacesByCategory } from "@/lib/data";
import type { CategoryId } from "@/lib/types";

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category: category.id }));
}

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category: rawCategory } = await params;
  const category = rawCategory as CategoryId;

  if (!CATEGORY_LABELS[category]) {
    notFound();
  }

  const places = getPlacesByCategory(category);
  const current = CATEGORIES.find((item) => item.id === category);

  return (
    <main className="grid-overlay">
      <section className="container space-y-8 py-12">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
            {current?.label_zh}
          </p>
          <h1 className="font-[var(--font-display)] text-3xl font-semibold">
            {REGION_LABELS.shanghai} {current?.label_ko}
          </h1>
          <p className="text-sm text-[color:var(--muted)]">
            {places.length}개 장소
          </p>
        </div>

        <CategoryTabs active={category} />

        <PlaceListClient places={places} />
      </section>
    </main>
  );
}
