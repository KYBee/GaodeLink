import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import CopyButton from "@/components/CopyButton";
import { buildAmapPoiDetailUrl, buildAmapSearchUrl } from "@/lib/amap";
import { CATEGORY_LABELS, REGION_LABELS, REGIONS } from "@/lib/constants";
import {
  getBrandById,
  getPlaceBySlug,
  getSourcesByIds,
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
  const sources = getSourcesByIds(place.source_ids);
  const hasPoiid = Boolean(place.amap_poiid?.trim());
  const amapUri = place.amap_uri?.trim() || "";
  const searchKeyword =
    place.amap_search_keyword?.trim() || place.name_zh?.trim() || "";
  const hasSearchFallback = Boolean(searchKeyword);
  const searchFallbackUrl = hasSearchFallback
    ? buildAmapSearchUrl(searchKeyword, place.amap_search_city ?? "")
    : undefined;
  const poiUrl = amapUri || (hasPoiid
    ? buildAmapPoiDetailUrl(place.amap_poiid)
    : searchFallbackUrl ?? "");
  const regionLabel =
    REGION_LABELS[region] ??
    REGIONS.find((item) => item.id === region)?.label_ko ??
    region;
  const searchUrl = brand
    ? buildAmapSearchUrl({
        keyword: brand.amap_search_keyword,
        city: brand.amap_city,
      })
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
                대표 지점 POI 상세로 바로 열립니다.
              </p>
            </div>
            <a
              href={poiUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-full bg-[color:var(--point)] px-5 py-2 text-sm font-semibold text-white"
            >
              고덕지도에서 열기
            </a>
          </div>

          <div className="flex flex-wrap gap-2">
            <CopyButton label="중국어명 복사" value={place.name_zh} />
            <CopyButton label="고덕링크 복사" value={poiUrl} />
            {searchUrl && brand && (
              <a
                href={searchUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-[color:var(--ring)]/20 px-4 py-2 text-sm font-semibold"
              >
                더보기: {brand.name_ko} {regionLabel} 지점
              </a>
            )}
          </div>
        </div>

        <div className="surface space-y-4 p-6">
          <h3 className="text-lg font-semibold">출처</h3>
          <ul className="space-y-3">
            {sources.map((source) => (
              <li key={source.id} className="text-sm">
                <a
                  href={source.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-col gap-1"
                >
                  <span className="font-semibold">{source.title}</span>
                  <span className="text-xs text-[color:var(--muted)]">
                    {source.author ? `${source.author} · ` : ""}
                    {source.type}
                    {source.published_at ? ` · ${source.published_at}` : ""}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
