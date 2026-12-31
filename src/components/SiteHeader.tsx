import Link from "next/link";
import HeaderSearch from "@/components/HeaderSearch";
import MyListLink from "@/components/MyListLink";
import ThemeToggle from "@/components/ThemeToggle";
import { getAllCardNews } from "@/lib/cardnews";
import { hasBlogPosts } from "@/lib/data";

export interface HeaderBack {
  href: string;
  label: string;
}

interface SiteHeaderProps {
  /** 폰 화면 왼쪽 위에 로고 대신 보일 '뒤로' 링크. 예: { href: "/", label: "도시 고르기" } */
  back?: HeaderBack;
  /** 검색 화면처럼 본문에 큰 검색창이 있으면 PC 머리말 검색창을 숨긴다(같은 검색창이 두 개 보이지 않게). */
  hideSearch?: boolean;
}

export function BackChevron() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 5l-7 7 7 7" />
    </svg>
  );
}

const NAV_LINK_BASE = "min-h-11 items-center text-[15px] font-bold transition hover:text-[color:var(--accent-text)]";
const NAV_LINK = `inline-flex ${NAV_LINK_BASE}`;
// 폰에서는 숨기고 PC 메뉴에만 보이는 링크.
const NAV_LINK_PC = `hidden ${NAV_LINK_BASE} md:inline-flex`;

// 폰: 첫 줄에 로고(또는 뒤로) + 중국어 + 화면 모드 + 내 리스트, 둘째 줄에 글자 메뉴(블로그, 카드뉴스).
// 첫 줄에 둥근 버튼을 하나 더 넣으면 좁은 폰에서 로고가 밀려서, 읽을거리는 둘째 줄에 글자로 둔다.
// PC: 위쪽 띠에 메뉴와 전체 검색까지.
// 머리말 링크는 모든 화면에 있어서 미리 받아 두지 않는다(prefetch={false}). 미리 받으면 화면마다
// 내 리스트(장소 전체 목록)와 도시 화면까지 수백 KB를 더 받아 느린 로밍에서 화면이 늦게 뜬다.
export default function SiteHeader({ back, hideSearch = false }: SiteHeaderProps) {
  const showBlog = hasBlogPosts();
  const showCardNews = getAllCardNews().length > 0;
  return (
    <header className="md:border-b md:border-[color:var(--ring)]/12 md:bg-[color:var(--card)]">
      <nav
        aria-label="사이트 이동"
        className="container flex flex-wrap items-center justify-between gap-x-2 pt-4 md:justify-start md:gap-x-7 md:gap-y-3 md:py-3.5"
      >
        {back ? (
          <>
            <Link prefetch={false} href={back.href} className="flex min-h-11 items-center gap-1.5 whitespace-nowrap text-[15px] font-bold md:hidden">
              <BackChevron />
              {back.label}
            </Link>
            <Link prefetch={false} href="/" className="hidden min-h-11 items-center text-[22px] font-black tracking-tight md:flex">
              고덕링크
            </Link>
          </>
        ) : (
          <Link prefetch={false} href="/" className="flex min-h-11 items-center text-xl font-black tracking-tight md:text-[22px]">
            고덕링크
          </Link>
        )}
        <div className="order-last flex w-full gap-5 md:order-none md:w-auto md:gap-6">
          <Link prefetch={false} href="/#regions" className={NAV_LINK_PC}>
            도시
          </Link>
          {showBlog && (
            <Link prefetch={false} href="/blog" className={NAV_LINK}>
              블로그
            </Link>
          )}
          {showCardNews && (
            <Link prefetch={false} href="/cardnews" className={NAV_LINK}>
              카드뉴스
            </Link>
          )}
          <Link prefetch={false} href="/guide" className={NAV_LINK_PC}>
            고덕지도 안내
          </Link>
          <Link prefetch={false} href="/phrases" className={NAV_LINK_PC}>
            급할 때 중국어
          </Link>
        </div>
        <div className="flex items-center gap-1.5 md:flex-[1_1_240px] md:justify-end md:gap-2.5">
          {!hideSearch && (
            <HeaderSearch className="hidden max-w-80 flex-[1_1_200px] md:block" inputClassName="h-11 text-sm" />
          )}
          {/* 폰에서는 급할 때 쓰는 중국어로 바로 가는 작은 버튼을 첫 줄에 둔다. */}
          <Link
            prefetch={false}
            href="/phrases"
            aria-label="급할 때 쓰는 중국어"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ring)]/30 text-[17px] font-black transition hover:border-[color:var(--ring)]/60 md:hidden"
          >
            <span aria-hidden="true" lang="zh-CN" className="zh">
              中
            </span>
          </Link>
          <ThemeToggle />
          <MyListLink />
        </div>
      </nav>
    </header>
  );
}
