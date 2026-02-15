import Link from "next/link";
import { notFound } from "next/navigation";
import { CATEGORIES, REGIONS } from "@/lib/constants";
import { getPublishedPlacesByRegion, getPublishedRegions } from "@/lib/data";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getPublishedRegions().map((region) => ({ region }));
}

export default async function RegionPage({
  params,
}: {
  params: Promise<{ region: string }>;
}) {
  const { region: regionParam } = await params;
  const knownRegion = REGIONS.find((item) => item.id === regionParam);
  const places = getPublishedPlacesByRegion(regionParam);
  if (places.length === 0) {
    notFound();
  }

  const region = knownRegion ?? {
    id: regionParam,
    label_ko: regionParam,
    label_zh: regionParam.toUpperCase(),
    tagline: "카테고리에서 대표 지점을 확인하세요",
  };

  return (
    <main className="grid-overlay">
      <section className="container space-y-10 py-16">
        <header className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
            {region.label_zh}
          </p>
          <h1 className="font-[var(--font-display)] text-3xl font-semibold md:text-5xl">
            {region.label_ko} 고덕지도 원클릭
          </h1>
          <p className="max-w-2xl text-sm text-[color:var(--muted)] md:text-base">
            {region.tagline}. 카테고리에서 대표 지점을 고르면 고덕지도
            POI 상세로 바로 이동합니다.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          {CATEGORIES.map((category) => (
            <Link
              key={category.id}
              href={`/${region.id}/${category.id}`}
              className="surface group grid gap-3 p-6 transition hover:-translate-y-1"
            >
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-[color:var(--ring)]/20 px-3 py-1 text-xs font-semibold text-[color:var(--muted)]">
                  {category.label_zh}
                </span>
                <span className="text-xs font-semibold text-[color:var(--point)]">
                  {category.label_ko}
                </span>
              </div>
              <h2 className="text-2xl font-semibold">{category.label_ko}</h2>
              <p className="text-sm text-[color:var(--muted)]">
                {category.blurb}
              </p>
            </Link>
          ))}
        </div>

        
      </section>
    </main>
  );
}
