import Link from "next/link";
import AmapOpenButton from "@/components/AmapOpenButton";
import { MapButtonLabel } from "@/components/MapButtonLabel";
import CopyButton from "@/components/CopyButton";
import JsonLd from "@/components/JsonLd";
import SaveButton from "@/components/SaveButton";
import ShowLink from "@/components/ShowLink";
import SiteHeader from "@/components/SiteHeader";
import { buildAmapLink } from "@/lib/amap";
import { CATEGORY_LABELS, REGION_LABELS } from "@/lib/constants";
import { getDianpingState } from "@/lib/dianping";
import { getMapTarget } from "@/lib/mapTarget";
import { formatBlogDate } from "@/lib/blogFormat";
import { placeKey } from "@/lib/mylist";
import { getPostsForPlace } from "@/lib/placePosts";
import { PC_WEB_BUTTON_LABEL, PC_WEB_NOTE, PHONE_OPEN_LEAD, PHONE_OPEN_TITLE, phoneOpenTarget } from "@/lib/phoneOpen";
import { qrSvg } from "@/lib/qr";
import { placeJsonLd } from "@/lib/seo";
import { showPath } from "@/lib/showLink";
import { SITE_URL } from "@/lib/site";
import type { Brand, Place } from "@/lib/types";

interface PlaceDetailProps {
  place: Place;
  brand?: Brand;
}

const PRIMARY_BUTTON =
  "rounded-2xl bg-[color:var(--point-strong)] px-6 text-center font-bold text-white transition hover:opacity-90";

// 테두리 버튼 줄: 높이 48px, 모서리 14px
const OUTLINE_BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--card)] px-[18px] text-center text-[15px] font-bold text-[color:var(--ink)] transition hover:border-[color:var(--ring)]/60 sm:w-auto";
// CopyButton은 모양을 받지 않아서 감싸는 요소에서 맞춘다.
const COPY_WRAP =
  "contents [&>button]:inline-flex [&>button]:min-h-12 [&>button]:items-center [&>button]:justify-center [&>button]:rounded-[14px] [&>button]:border-[1.5px] [&>button]:bg-[color:var(--card)] [&>button]:px-[18px] [&>button]:py-0 [&>button]:text-[15px] [&>button]:font-bold";

// 주소 옆 '주소 복사'는 작은 칩. CopyButton의 기본 모양(폰에서 가로 전체)을 덮어쓴다.
const ADDRESS_COPY_WRAP =
  "contents [&>button]:w-auto [&>button]:min-h-9 [&>button]:rounded-full [&>button]:px-3 [&>button]:py-1 [&>button]:text-[13px] [&>button]:font-bold";

const AFTER_MAP_BUTTONS = [
  { zh: "路线", ko: "길찾기" },
  { zh: "打车", ko: "택시 부르기" },
];

/** 폰에서 중국어 이름 글자 크기. 지점명까지 붙은 긴 이름이 네 줄로 늘어져 버튼을 밀어내지 않게 줄인다. */
function zhMobileSize(nameZh: string): string {
  const length = Array.from(nameZh).length;
  if (length <= 5) return "text-[64px]";
  if (length <= 8) return "text-[48px]";
  return "text-[40px]";
}

/** 태블릿·PC에서 중국어 이름 글자 크기. 지점명이 붙은 긴 이름이 168px로 서너 줄을 차지해 첫 화면을 덮지 않게 줄인다. */
function zhWideSize(nameZh: string): string {
  const length = Array.from(nameZh).length;
  if (length <= 5) return "sm:text-[92px] md:text-[128px] lg:text-[168px]";
  if (length <= 8) return "sm:text-[72px] md:text-[96px] lg:text-[120px]";
  return "sm:text-[56px] md:text-[64px] lg:text-[80px]";
}

// 장소 상세 화면은 이 컴포넌트 한 벌만 쓴다. (/place/[slug], /[region]/place/[slug] 공용)
export default async function PlaceDetail({ place, brand }: PlaceDetailProps) {
  const regionLabel = REGION_LABELS[place.region] ?? place.region;
  const target = getMapTarget(place);
  const mapCopyUrl = buildAmapLink(target.place, "web");
  // 폰 카메라로 찍을 주소. 빌드할 때 QR을 그려 둔다.
  const phoneUrl = buildAmapLink(target.place, "mobile");
  const phoneQr = await qrSvg(phoneUrl);
  const dianping = getDianpingState(place);
  const posts = getPostsForPlace(placeKey(place));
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
      <div className="container flex flex-wrap gap-10 py-8 md:pb-14 md:pt-8">
        <section className="flex min-w-0 flex-[999_1_520px] flex-col gap-8 md:gap-[18px]">
          <header className="space-y-3 md:flex md:flex-col md:gap-[18px] md:space-y-0">
            <nav
              aria-label="위치"
              className="flex flex-wrap items-center gap-x-1.5 text-sm font-bold text-[color:var(--muted)]"
            >
              {/* 위치 링크는 도시·분류 목록 전체를 미리 받게 해서(각 70KB쯤) 누를 때만 받는다. */}
              <Link
                prefetch={false}
                href={`/${place.region}`}
                className="inline-flex min-h-11 items-center !underline underline-offset-4 md:min-h-0"
              >
                {regionLabel}
              </Link>
              <span aria-hidden="true">·</span>
              <Link
                prefetch={false}
                href={`/${place.region}/${place.category}`}
                className="inline-flex min-h-11 items-center !underline underline-offset-4 md:min-h-0"
              >
                {CATEGORY_LABELS[place.category]}
              </Link>
            </nav>
            <p
              lang="zh-CN"
              className={`zh break-words font-black leading-none tracking-tight ${zhMobileSize(place.name_zh)} ${zhWideSize(place.name_zh)}`}
            >
              {place.name_zh}
            </p>
            <h1 className="break-words text-[26px] font-black leading-tight tracking-tight md:text-[40px]">
              {place.name_ko}
            </h1>
            {place.address_zh && (
              // 주소는 출처 3곳으로 확인한 곳만 있다. 복사 버튼은 주소 옆 작은 칩으로 두어, 아래 버튼과 '지도를 연 다음' 안내를 밀어내지 않는다.
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-[15px] leading-relaxed md:text-[17px]">
                <span className="text-sm font-bold text-[color:var(--muted)]">주소</span>
                <span lang="zh-CN" className="zh break-all font-bold">
                  {place.address_zh}
                </span>
                <span className={ADDRESS_COPY_WRAP}>
                  <CopyButton label="주소 복사" value={place.address_zh} />
                </span>
              </p>
            )}
            {place.long_desc && (
              <p className="max-w-[560px] text-[15px] leading-relaxed text-[color:var(--body-text)] md:text-[17px] md:leading-[1.7]">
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


          {/* 폰에서는 두 줄 두 칸으로 놓아 '지도를 연 다음' 안내까지 첫 화면에 들어오게 한다. 홀수면 마지막 버튼이 한 줄을 다 쓴다. */}
          <div className="grid grid-flow-row-dense grid-cols-2 gap-2.5 [&>*:last-child:nth-child(odd)]:col-span-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center">
            <span className={COPY_WRAP}>
              <CopyButton label="중국어명 복사" value={place.name_zh} />
            </span>
            <ShowLink
              href={showPath(place, target.isChain)}
              className={OUTLINE_BUTTON}
            >
              보여주기
            </ShowLink>
            <SaveButton
              placeKey={placeKey(place)}
              placeName={place.name_ko}
              className="w-full sm:w-auto"
            />
            <span className={COPY_WRAP}>
              <CopyButton label="링크 복사" value={mapCopyUrl} />
            </span>
            {dianping?.kind === "link" && (
              <a
                href={dianping.url}
                target="_blank"
                rel="noopener noreferrer"
                className={OUTLINE_BUTTON}
              >
                디엔핑에서 보기
              </a>
            )}
            {dianping?.kind === "none" && (
              <span
                className="inline-flex min-h-12 w-full items-center justify-center rounded-[14px] border-[1.5px] border-dashed border-[color:var(--ring)]/25 px-[18px] text-[15px] font-bold text-[color:var(--muted)] sm:w-auto"
              >
                디엔핑에 없음
              </span>
            )}
            {brandSearchPlace && brand && (
              <AmapOpenButton place={brandSearchPlace} className={OUTLINE_BUTTON}>
                더보기: {brand.name_ko} {regionLabel} 지점
              </AmapOpenButton>
            )}
          </div>

          {/* 가 본 후기는 버튼 아래에 둔다. 주소와 후기가 둘 다 있는 곳에서 '담기'가 폰 하단 지도 버튼 뒤로 밀리지 않게. */}
          {posts.length > 0 && (
            <section aria-labelledby="place-posts" className="flex flex-col gap-2.5">
              <h2 id="place-posts" className="text-sm font-bold text-[color:var(--muted)] md:text-[15px]">
                가 본 후기
              </h2>
              <ul className="flex flex-col gap-2.5">
                {posts.map((post) => (
                  <li key={post.slug}>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="flex items-center gap-3 rounded-[18px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-2.5 pr-4 transition hover:border-[color:var(--ring)]/30"
                    >
                      {post.cover && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={post.cover} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />
                      )}
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-[15px] font-bold leading-snug">{post.title}</span>
                        <span className="text-xs text-[color:var(--muted)]">
                          {post.visited ? `${formatBlogDate(post.visited)} 방문` : formatBlogDate(post.date)}
                        </span>
                      </span>
                      <span aria-hidden="true" className="ml-auto text-lg text-[color:var(--muted)]">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
              {target.isChain && (
                <p className="text-xs text-[color:var(--muted)]">후기는 글에 적힌 지점 기준이에요. 다른 지점은 메뉴나 분위기가 다를 수 있어요.</p>
              )}
            </section>
          )}

          <section aria-labelledby="after-map" className="flex flex-col gap-2 md:mt-3 md:gap-[18px]">
            <h2 id="after-map" className="text-sm font-bold text-[color:var(--muted)] md:text-[15px]">
              지도를 연 다음
            </h2>
            <ul className="flex flex-wrap gap-2 md:gap-2.5">
              {AFTER_MAP_BUTTONS.map((item) => (
                <li
                  key={item.zh}
                  className="flex flex-1 items-center gap-2.5 rounded-[14px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-3 py-2.5 md:flex-none md:gap-3 md:px-4 md:py-3"
                >
                  <span lang="zh-CN" className="zh text-xl font-black md:text-2xl">
                    {item.zh}
                  </span>
                  <span className="text-[13px] text-[color:var(--muted)] md:text-sm">{item.ko}</span>
                </li>
              ))}
            </ul>
            <p>
              <Link prefetch={false} href="/guide" className="text-[13px] font-bold text-[color:var(--ink)] !underline underline-offset-4">
                고덕지도 사용법: 지도를 연 다음 누를 버튼
              </Link>
            </p>
          </section>

          {/* 폰에서 앱으로 열 때 도움말. PC는 오른쪽 상자가 대신한다. */}
          <div className="space-y-1 text-xs leading-relaxed text-[color:var(--muted)] md:hidden">
            <p>
              안 열리면 ‘중국어명 복사’로 복사해서 고덕지도 검색창에 붙여넣어
              주세요.
            </p>
            <p>
              앱에서 휴대폰 번호 로그인 창이 뜨면 닫고, 여기로 돌아와 한 번 더 눌러 주세요.
            </p>
          </div>
        </section>

        {/* PC: 폰 카메라로 찍어서 고덕지도 앱으로 넘긴다. */}
        <aside
          aria-labelledby="phone-open"
          className="hidden max-w-[380px] flex-[1_1_320px] flex-col items-center gap-4 self-start rounded-3xl border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-7 md:flex"
        >
          <h2 id="phone-open" className="text-xl font-black">
            {PHONE_OPEN_TITLE}
          </h2>
          <div
            role="img"
            aria-label={`${PHONE_OPEN_TITLE} QR 코드`}
            data-qr-url={phoneUrl}
            className="size-[200px] overflow-hidden rounded-xl bg-white p-1 [&>svg]:size-full"
            dangerouslySetInnerHTML={{ __html: phoneQr }}
          />
          <p className="text-center text-sm leading-relaxed text-[color:var(--muted)]">
            {PHONE_OPEN_LEAD}
            <br />
            {phoneOpenTarget(place.name_ko, target.isChain)}
          </p>
          <AmapOpenButton
            place={target.place}
            desktop="direct"
            className="min-h-[52px] w-full rounded-2xl bg-[color:var(--point-strong)] px-6 text-base font-bold text-white transition hover:opacity-90"
          >
            {PC_WEB_BUTTON_LABEL}
          </AmapOpenButton>
          <p className="text-center text-xs leading-normal text-[color:var(--muted)]">{PC_WEB_NOTE}</p>
        </aside>
      </div>

      {/* 폰에서는 엄지가 닿는 화면 아래에 항상 떠 있다. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-[color:var(--ring)]/12 bg-[color:var(--card)] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 md:hidden">
        <AmapOpenButton
          place={target.place}
          className={`block min-h-14 w-full text-lg ${PRIMARY_BUTTON}`}
        >
          <MapButtonLabel target={target} />
        </AmapOpenButton>
        <p className="mt-2 text-center text-xs text-[color:var(--muted)]">
          고덕지도 앱에서 열려요. 앱이 없으면 설치 안내가 나와요
        </p>
      </div>
    </main>
  );
}
