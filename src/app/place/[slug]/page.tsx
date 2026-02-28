import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import AmapOpenButton from "@/components/AmapOpenButton";
import CopyButton from "@/components/CopyButton";
import ButtonGroup from "@/components/ButtonGroup";
import { buildAmapLink } from "@/lib/amap";
import { isLikelyChainPlace } from "@/lib/chain";
import { CATEGORY_LABELS } from "@/lib/constants";
import { getPlaceById, publishedPlaces, resolvePlaceBySlugInput } from "@/lib/data";

export function generateStaticParams() {
  const keys = new Set<string>();
  for (const place of publishedPlaces) {
    keys.add(place.id);
    keys.add(place.slug);
  }
  return Array.from(keys).map((slug) => ({ slug }));
}

export default async function PlaceDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const placeById = getPlaceById(slug);
  const { place, canonicalSlug, wasLegacySlug } = placeById
    ? { place: placeById, canonicalSlug: slug, wasLegacySlug: false }
    : resolvePlaceBySlugInput(slug);

  if (wasLegacySlug) {
    permanentRedirect(`/place/${canonicalSlug}`);
  }

  if (!place) {
    notFound();
  }

  const isChainPlace = isLikelyChainPlace(place);
  const mapButtonLabel = isChainPlace ? "지도에서 지점 선택" : "지도 열기";
  const mapPlace = isChainPlace
    ? { ...place, amap_search_keyword: place.name_zh }
    : place;
  const mapCopyUrl = buildAmapLink(mapPlace, "web");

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
            {isChainPlace && (
              <p className="text-xs text-[color:var(--muted)]">
                체인 매장은 검색 결과에서 가까운 지점을 선택하세요.
              </p>
            )}
          </div>

          <ButtonGroup>
            <AmapOpenButton
              place={mapPlace}
              className="w-full sm:w-auto rounded-full bg-[color:var(--point)] px-5 py-3 text-center text-sm font-semibold text-white transition hover:opacity-90"
            >
              {mapButtonLabel}
            </AmapOpenButton>
            <CopyButton label="중국어명 복사" value={place.name_zh} />
            <CopyButton label="링크 복사" value={mapCopyUrl} />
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
