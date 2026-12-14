import Link from "next/link";
import CategoryTabs from "@/components/CategoryTabs";
import PlaceListClient from "@/components/PlaceListClient";
import SiteHeader from "@/components/SiteHeader";
import { bundleCategorySummary, bundlePath } from "@/lib/bundles";
import { categoryTabs, countByCategory, resolveRegion } from "@/lib/cityOverview";
import { CATEGORIES, CATEGORY_LABELS, REGION_LABELS } from "@/lib/constants";
import {
  getBundlePlaces,
  getBundlesByRegion,
  getPlacesByRegionCategory,
  getPublishedPlacesByRegion,
} from "@/lib/data";
import type { CategoryId, RegionId } from "@/lib/types";

interface CityPlaceListProps {
  region: RegionId;
  category: CategoryId;
  /** 도시 첫 화면(/{도시})에서만 묶음 카드를 보여 준다. */
  showBundles?: boolean;
}

// 도시를 고르면 바로 보이는 장소 목록: 제목 + 분류 탭 + 카드 (+ 묶음).
// /{도시} 는 첫 분류(보통 여행지)를, /{도시}/{분류} 는 그 분류를 보여 준다.
export default function CityPlaceList({ region, category, showBundles = false }: CityPlaceListProps) {
  const places = getPlacesByRegionCategory(region, category);
  const current = CATEGORIES.find((item) => item.id === category);
  const regionInfo = resolveRegion(region);
  const regionLabel = REGION_LABELS[region] ?? regionInfo.label_ko;
  const tabs = categoryTabs(countByCategory(getPublishedPlacesByRegion(region)));
  const bundles = (showBundles ? getBundlesByRegion(region) : []).map((bundle) => ({
    bundle,
    summary: bundleCategorySummary(
      getBundlePlaces(bundle).map((place) => place.category),
      CATEGORY_LABELS
    ),
  }));

  return (
    <main className="grid-overlay min-h-screen">
      <SiteHeader back={{ href: "/", label: "도시 고르기" }} />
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

        <p className="hidden text-sm text-[color:var(--muted)] md:block">
          PC에서 &quot;지도 열기&quot;를 누르면 폰으로 넘기는 QR이 떠요.
        </p>
      </section>
    </main>
  );
}
