import Link from "next/link";
import AmapOpenButton from "@/components/AmapOpenButton";
import CopyButton from "@/components/CopyButton";
import JsonLd from "@/components/JsonLd";
import SaveButton from "@/components/SaveButton";
import SiteHeader from "@/components/SiteHeader";
import { buildAmapLink } from "@/lib/amap";
import { CATEGORY_LABELS, REGION_LABELS } from "@/lib/constants";
import { getMapTarget } from "@/lib/mapTarget";
import { placeKey } from "@/lib/mylist";
import { placeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import type { Brand, Place } from "@/lib/types";

interface PlaceDetailProps {
  place: Place;
  brand?: Brand;
}

const PRIMARY_BUTTON =
  "rounded-2xl bg-[color:var(--point-strong)] px-6 text-center font-bold text-white transition hover:opacity-90";

// 장소 상세 화면은 이 컴포넌트 한 벌만 쓴다. (/place/[slug], /[region]/place/[slug] 공용)
export default function PlaceDetail({ place, brand }: PlaceDetailProps) {
  const regionLabel = REGION_LABELS[place.region] ?? place.region;
  const target = getMapTarget(place);
  const mapCopyUrl = buildAmapLink(target.place, "web");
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
    <main className="grid-overlay pb-36 md:pb-0">
      <JsonLd data={placeJsonLd(place, regionLabel, SITE_URL)} />
      <SiteHeader />
      <section className="container space-y-8 py-8 md:py-12">
        <header className="space-y-3">
          <Link
            href={`/${place.region}/${place.category}`}
            className="inline-flex min-h-11 items-center text-sm font-bold text-[color:var(--muted)] underline-offset-4 hover:underline"
          >
            {regionLabel} · {CATEGORY_LABELS[place.category]}
          </Link>
          <p
            lang="zh-CN"
            className="zh break-words text-[64px] font-black leading-none tracking-tight sm:text-[92px] md:text-[128px]"
          >
            {place.name_zh}
          </p>
          <h1 className="break-words text-[26px] font-black leading-tight tracking-tight md:text-4xl">
            {place.name_ko}
          </h1>
          {place.long_desc && (
            <p className="max-w-2xl text-[15px] leading-relaxed text-[color:var(--muted)] md:text-base">
              {place.long_desc}
            </p>
          )}
          {target.isChain && (
            <p className="text-sm text-[color:var(--muted)]">
              체인 매장은 검색 결과에서 가까운 지점을 선택하세요.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {place.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-[color:var(--tag-bg)] px-3 py-1 text-xs font-medium"
              >
                #{tag}
              </span>
            ))}
          </div>
        </header>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <AmapOpenButton
            place={target.place}
            className={`hidden min-h-14 text-lg md:block ${PRIMARY_BUTTON}`}
          >
            {target.label}
          </AmapOpenButton>
          <SaveButton placeKey={placeKey(place)} placeName={place.name_ko} />
          <Link
            href={`/show?zh=${encodeURIComponent(place.name_zh)}&ko=${encodeURIComponent(place.name_ko)}`}
            className="w-full rounded-full border border-[color:var(--ring)]/30 px-5 py-3 text-center text-sm font-semibold transition hover:border-[color:var(--point)]/40 sm:w-auto"
          >
            보여주기
          </Link>
          <CopyButton label="중국어명 복사" value={place.name_zh} />
          <CopyButton label="링크 복사" value={mapCopyUrl} />
          {brandSearchPlace && brand && (
            <AmapOpenButton
              place={brandSearchPlace}
              className="w-full rounded-full border border-[color:var(--ring)]/20 px-5 py-3 text-center text-sm font-semibold sm:w-auto"
            >
              더보기: {brand.name_ko} {regionLabel} 지점
            </AmapOpenButton>
          )}
        </div>

        <div className="space-y-1 text-xs leading-relaxed text-[color:var(--muted)]">
          <p>
            안 열리면 ‘중국어명 복사’로 복사해서 고덕지도 검색창에 붙여넣어
            주세요.
          </p>
          <p>
            앱에서 휴대폰 번호 로그인 창이 뜨면 닫고, 여기로 돌아와 한 번 더 눌러 주세요.
          </p>
          <p>PC/일부 브라우저에서는 보안 페이지로 이동할 수 있어요.</p>
          <p>
            <Link href="/guide" className="font-bold text-[color:var(--ink)] underline underline-offset-4">
              고덕지도 사용법: 지도를 연 다음 누를 버튼
            </Link>
          </p>
        </div>
      </section>

      {/* 폰에서는 엄지가 닿는 화면 아래에 항상 떠 있다. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[color:var(--ring)]/12 bg-[color:var(--card)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 md:hidden">
        <AmapOpenButton
          place={target.place}
          className={`block min-h-14 w-full text-lg ${PRIMARY_BUTTON}`}
        >
          {target.label}
        </AmapOpenButton>
        <p className="mt-2 text-center text-xs text-[color:var(--muted)]">
          고덕지도 앱에서 열려요. 앱이 없으면 설치 안내가 나와요
        </p>
      </div>
    </main>
  );
}
