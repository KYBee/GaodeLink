import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import { bundleCategorySummary, bundlePath } from "@/lib/bundles";
import { categoryCards, resolveRegion } from "@/lib/cityOverview";
import { CATEGORY_LABELS, REGIONS } from "@/lib/constants";
import {
  getBundlePlaces,
  getBundlesByRegion,
  getPublishedPlacesByRegion,
  getPublishedRegions,
} from "@/lib/data";
import {
  buildPageMetadata,
  regionDescription,
  regionPath,
  regionTitle,
} from "@/lib/seo";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getPublishedRegions().map((region) => ({ region }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string }>;
}): Promise<Metadata> {
  const { region: regionParam } = await params;
  const places = getPublishedPlacesByRegion(regionParam);
  if (places.length === 0) return {};
  const known = REGIONS.find((item) => item.id === regionParam);
  const label = known?.label_ko ?? regionParam;
  return buildPageMetadata({
    title: regionTitle(label, known?.label_zh),
    description: regionDescription(label, known?.tagline, places.length),
    path: regionPath(regionParam),
  });
}

function ChevronRight() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}

// 도시 화면: 분류 카드 세 장과 묶음 카드. 폰은 한 줄씩, PC는 세 칸.
export default async function RegionPage({
  params,
}: {
  params: Promise<{ region: string }>;
}) {
  const { region: regionParam } = await params;
  const places = getPublishedPlacesByRegion(regionParam);
  if (places.length === 0) {
    notFound();
  }

  const region = resolveRegion(regionParam);
  const cards = categoryCards(places);
  const bundles = getBundlesByRegion(region.id).map((bundle) => ({
    bundle,
    summary: bundleCategorySummary(
      getBundlePlaces(bundle).map((place) => place.category),
      CATEGORY_LABELS
    ),
  }));

  return (
    <main className="grid-overlay min-h-screen">
      <SiteHeader back={{ href: "/", label: "도시 고르기" }} />
      <section className="container flex flex-col gap-3.5 pb-12 pt-3.5 md:gap-5 md:pb-16 md:pt-10">
        <header className="flex items-end justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="text-[28px] font-black tracking-tight md:text-[44px]">{region.label_ko}</h1>
            <p className="text-sm text-[color:var(--muted)] md:text-base">
              {region.tagline} · 장소 {places.length}곳
            </p>
          </div>
          <span lang="zh-CN" className="zh shrink-0 text-[72px] font-black leading-none md:text-[112px]">
            {region.label_zh}
          </span>
        </header>

        <nav aria-label="분류" className="grid gap-3.5 md:mt-2 md:grid-cols-3 md:gap-4">
          {cards.map((card) => (
            <Link
              key={card.id}
              href={`/${region.id}/${card.id}`}
              className="flex min-h-11 items-center justify-between gap-3 rounded-[18px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-4 py-3.5 transition hover:border-[color:var(--ring)]/30 md:px-5 md:py-5"
            >
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-lg font-black md:text-xl">
                  {card.label}{" "}
                  <span className="text-sm font-bold text-[color:var(--muted)]">{card.count}곳</span>
                </span>
                <span className="truncate text-[13px] text-[color:var(--muted)] md:text-sm">{card.subtitle}</span>
              </span>
              <ChevronRight />
            </Link>
          ))}
        </nav>

        {bundles.length > 0 && (
          <section aria-labelledby="bundles-heading" className="flex flex-col gap-3.5 md:mt-4">
            <h2 id="bundles-heading" className="mt-1.5 text-[15px] font-bold text-[color:var(--muted)]">
              묶어서 보기
            </h2>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-4">
              {bundles.map(({ bundle, summary }) => (
                <Link
                  key={bundle.id}
                  href={bundlePath(bundle)}
                  className="flex min-h-24 flex-col gap-1.5 rounded-[18px] bg-[color:var(--ink)] p-3.5 text-[color:var(--card)]! transition hover:opacity-90 md:p-5"
                >
                  <span className="text-xs font-bold opacity-80">묶음</span>
                  <span className="text-base font-black leading-snug md:text-lg">{bundle.title}</span>
                  {summary && <span className="text-xs opacity-80">{summary}</span>}
                </Link>
              ))}
            </div>
          </section>
        )}
      </section>
    </main>
  );
}
