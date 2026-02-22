import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import CopyButton from "@/components/CopyButton";
import ActionButton from "@/components/ActionButton";
import ButtonGroup from "@/components/ButtonGroup";
import { buildAmapPoiDetailUrl, buildAmapSearchUrl } from "@/lib/amap";
import { CATEGORY_LABELS } from "@/lib/constants";
import { publishedPlaces, resolvePlaceBySlugInput } from "@/lib/data";

export function generateStaticParams() {
  return publishedPlaces.map((place) => ({ slug: place.slug }));
}

export default async function PlaceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { place, canonicalSlug, wasLegacySlug } = resolvePlaceBySlugInput(slug);

  if (wasLegacySlug) {
    permanentRedirect(`/place/${canonicalSlug}`);
  }

  if (!place) {
    notFound();
  }

  const hasPoiid = Boolean(place.amap_poiid?.trim());
  const amapUri = place.amap_uri?.trim() || "";
  const searchKeyword =
    place.amap_search_keyword?.trim() || place.name_zh?.trim() || "";
  const hasSearchFallback = Boolean(searchKeyword);
  const searchUrl = hasSearchFallback
    ? buildAmapSearchUrl(searchKeyword, place.amap_search_city ?? "")
    : null;
  const poiUrl = hasPoiid ? buildAmapPoiDetailUrl(place.amap_poiid) : null;
  const primaryUrl = amapUri || poiUrl || searchUrl || "";

  return (
    <main className="grid-overlay">
      <section className="container space-y-10 py-12">
        <header className="space-y-4">
          <Link
            href={`/${place.region}/${place.category}`}
            className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]"
          >
            {CATEGORY_LABELS[place.category]}
          </Link>
          <div className="space-y-2">
            <h1 className="font-[var(--font-display)] text-3xl font-semibold leading-tight md:text-5xl">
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

        <div className="surface space-y-6 p-5 sm:p-8">
          <div className="min-w-0 space-y-2">
            <h2 className="text-lg font-semibold">원클릭 이동</h2>
            <p className="break-words text-sm leading-relaxed text-[color:var(--muted)]">
              고덕지도에서 이 장소를 바로 엽니다.
            </p>
            <p className="break-words text-xs leading-relaxed text-[color:var(--muted)]">
              안 열리면 아래 ‘중국어명/링크’를 복사해서 고덕지도 검색창에
              붙여넣어 주세요.
            </p>
            {!hasPoiid && hasSearchFallback && (
              <p className="text-xs text-[color:var(--muted)]">
                여러 지점이 있어, 전체 지점 목록을 보여드려요.
              </p>
            )}
          </div>

          <ButtonGroup>
            <ActionButton as="a" href={`/go/${place.slug}`} variant="primary">
              고덕지도에서 열기
            </ActionButton>
            <CopyButton label="중국어명 복사" value={place.name_zh} />
            <CopyButton label="링크 복사" value={primaryUrl} />
          </ButtonGroup>

          <div className="space-y-1 text-xs leading-relaxed text-[color:var(--muted)]">
            <p>PC/일부 브라우저에서는 보안 페이지로 이동할 수 있어요.</p>
            <p>
              그럴 땐 중국어명을 복사해 고덕지도에서 검색하거나, 링크를
              복사해 외부 브라우저에서 열어보세요.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
