import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import AmapOpenButton from "@/components/AmapOpenButton";
import CopyButton from "@/components/CopyButton";
import { buildAmapLink } from "@/lib/amap";
import { isLikelyChainPlace } from "@/lib/chain";
import { CATEGORY_LABELS, REGION_LABELS, REGIONS } from "@/lib/constants";
import {
  getBrandById,
  getPlaceBySlug,
  normalizeSlugForRegion,
  publishedPlaces,
} from "@/lib/data";
import type { RegionId } from "@/lib/types";

export const dynamic = "force-static";

export function generateStaticParams() {
  return publishedPlaces.map((place) => ({
    region: place.region,
    slug: place.slug,
  }));
}

export default async function PlaceDetailPage({
  params,
}: {
  params: Promise<{ region: string; slug: string }>;
}) {
  const { region: rawRegion, slug: rawSlug } = await params;
  const region = rawRegion as RegionId;

  const normalizedSlug = normalizeSlugForRegion(region, rawSlug);
  if (normalizedSlug !== rawSlug) {
    permanentRedirect(`/${region}/place/${normalizedSlug}`);
  }

  const place = getPlaceBySlug(region, normalizedSlug);
  if (!place) {
    notFound();
  }

  const brand = place.brand_id ? getBrandById(place.brand_id) : undefined;
  const isChainPlace = isLikelyChainPlace(place);
  const mapButtonLabel = isChainPlace ? "지점 목록 보기" : "지도 열기";
  const mapPlace = isChainPlace
    ? { ...place, amap_search_keyword: place.name_zh }
    : place;
  const mapCopyUrl = buildAmapLink(mapPlace, "web");
  const regionLabel =
    REGION_LABELS[region] ??
    REGIONS.find((item) => item.id === region)?.label_ko ??
    region;
  const brandSearchPlace = brand
    ? {
        region: place.region,
        region_code: place.region_code,
        name_ko: brand.name_ko,
        name_zh: brand.name_zh,
        amap_search_keyword: brand.name_zh,
        amap_search_city: place.amap_search_city,
        amap_search_hint: place.amap_search_hint,
      }
    : undefined;

  return (
    <main className="grid-overlay">
      <section className="container space-y-10 py-12">
        <header className="space-y-4">
          <Link
            href={`/${region}/${place.category}`}
            className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]"
          >
            {CATEGORY_LABELS[place.category]} 카테고리
          </Link>
          <div className="space-y-2">
            <h1 className="font-[var(--font-display)] text-3xl font-semibold md:text-5xl">
              {place.name_ko}
            </h1>
            <p className="text-lg text-[color:var(--muted)]">{place.name_zh}</p>
            {place.long_desc && (
              <p className="text-sm text-[color:var(--muted)] md:text-base">
                {place.long_desc}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {place.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-black/5 px-3 py-1 text-xs font-medium"
              >
                #{tag}
              </span>
            ))}
          </div>
        </header>

        <div className="surface space-y-6 p-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-lg font-semibold">원클릭 이동</h2>
              <p className="text-sm text-[color:var(--muted)]">
                고덕지도 검색 결과를 바로 엽니다.
              </p>
              {isChainPlace && (
                <p className="mt-1 text-xs text-[color:var(--muted)]">
                  체인 매장은 검색 결과에서 가까운 지점을 선택하세요.
                </p>
              )}
            </div>
            <AmapOpenButton
              place={mapPlace}
              className="rounded-full bg-[color:var(--point)] px-5 py-2 text-sm font-semibold text-white"
            >
              {mapButtonLabel}
            </AmapOpenButton>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton label="중국어명 복사" value={place.name_zh} />
            <CopyButton label="고덕링크 복사" value={mapCopyUrl} />
            {brandSearchPlace && brand && (
              <AmapOpenButton
                place={brandSearchPlace}
                className="rounded-full border border-[color:var(--ring)]/20 px-4 py-2 text-sm font-semibold"
              >
                더보기: {brand.name_ko} {regionLabel} 지점
              </AmapOpenButton>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
