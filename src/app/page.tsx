import Link from "next/link";
import HeaderSearch from "@/components/HeaderSearch";
import SiteHeader from "@/components/SiteHeader";
import { blogLabel, getAllPosts } from "@/lib/blog";
import { getRegionDirectoryCards, publishedPlaces } from "@/lib/data";
import { countByRegion } from "@/lib/searchView";

const STEPS = [
  { title: "도시와 장소 고르기", body: "여행지·맛집·마트에서 찾거나 바로 검색" },
  { title: "‘지도 열기’ 누르기", body: "한자를 입력할 필요가 없어요" },
  { title: "고덕지도에서 확인", body: "앱이 없으면 웹에서 열려요" },
];

const CARD = "rounded-[18px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] md:rounded-[20px]";

export default function Home() {
  const counts = countByRegion(publishedPlaces);
  const regions = getRegionDirectoryCards().map((region) => ({
    ...region,
    count: counts[region.id] ?? 0,
  }));
  // 홈에서 바로 들어가는 블로그 입구: 사진 있는 최근 글 몇 편
  const posts = getAllPosts()
    .filter((post) => post.cover)
    .slice(0, 6);

  return (
    <main className="grid-overlay min-h-screen">
      <SiteHeader />
      <section className="container flex flex-col gap-3.5 pb-12 pt-3.5 md:gap-6 md:pb-16 md:pt-10">
        <h1 className="text-[26px] font-black leading-[1.3] tracking-[-0.02em] md:text-[52px] md:leading-[1.2] md:tracking-[-0.03em]">
          한자 입력 없이
          <br />
          고덕지도 열기
        </h1>

        {/* 자바스크립트 없이도 /search 로 넘어간다. PC는 머리말 검색창을 쓴다. */}
        <HeaderSearch
          className="md:hidden"
          inputClassName="h-12 px-4 text-[15px]"
          placeholder="전체 도시에서 검색 (예: 와이탄, 外滩, 훠궈)"
        />

        <ol
          aria-label="쓰는 방법"
          className={`${CARD} flex gap-3 px-3.5 py-3 md:flex-wrap md:gap-x-8 md:gap-y-5 md:px-6 md:py-[22px]`}
        >
          {STEPS.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-[1_1_0] flex-col gap-0.5 md:flex-[1_1_220px] md:flex-row md:items-start md:gap-3"
            >
              <span className="text-[13px] font-black text-[color:var(--accent-text)] md:text-[28px] md:leading-none">
                {index + 1}
              </span>
              <span className="flex flex-col gap-0.5">
                <span className="text-xs leading-[1.45] md:text-base md:font-bold">{step.title}</span>
                <span className="hidden text-sm text-[color:var(--muted)] md:block">{step.body}</span>
              </span>
            </li>
          ))}
        </ol>

        {posts.length > 0 && (
          <section aria-labelledby="home-blog" className="flex flex-col gap-2.5 md:gap-4">
            <div className="flex items-center justify-between gap-3">
              <h2 id="home-blog" className="text-lg font-black tracking-tight md:text-2xl">
                직접 가 본 후기
              </h2>
              <Link
                href="/blog"
                className="inline-flex min-h-11 shrink-0 items-center gap-1 text-sm font-bold text-[color:var(--accent-text)] md:text-[15px]"
              >
                블로그 전체 보기 <span aria-hidden="true">›</span>
              </Link>
            </div>
            <ul className="-mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 lg:grid-cols-6">
              {posts.map((post) => (
                <li key={post.slug} className="w-[168px] shrink-0 snap-start md:w-auto">
                  <Link
                    href={`/blog/${post.slug}`}
                    className={`${CARD} flex h-full flex-col gap-2 p-2 pb-3 transition hover:border-[color:var(--ring)]/40`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={post.cover} alt="" loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" />
                    <span className="px-1 text-[11px] font-bold text-[color:var(--accent-text)] md:text-xs">{blogLabel(post).split(" · ")[0]}</span>
                    <span className="line-clamp-3 px-1 text-[13px] font-bold leading-snug md:text-sm">{post.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div id="regions" className="grid scroll-mt-6 grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
          {regions.map((region) => (
            <Link
              key={region.id}
              href={`/${region.id}`}
              className={`${CARD} flex min-w-0 flex-col gap-0.5 px-3.5 py-3 transition hover:border-[color:var(--ring)]/40 md:gap-1 md:p-5`}
            >
              <span lang="zh-CN" className="zh break-words text-[30px] font-black leading-[1.2] md:text-[44px]">
                {region.label_zh}
              </span>
              <span className="text-base font-bold md:text-xl">{region.label_ko}</span>
              <span className="hidden text-sm text-[color:var(--muted)] md:block">{region.tagline}</span>
              <span className="text-xs text-[color:var(--muted)] md:text-[13px] md:font-bold md:text-[color:var(--accent-text)]">
                장소 {region.count}곳
              </span>
            </Link>
          ))}
        </div>

        <p className="flex flex-wrap gap-x-5 text-sm text-[color:var(--muted)]">
          <Link href="/guide" className="inline-flex min-h-11 items-center underline underline-offset-4">
            고덕지도가 처음이라면: 사용법 보기
          </Link>
          <Link href="/arrival-card" className="inline-flex min-h-11 items-center underline underline-offset-4">
            중국 입국신고서 작성 가이드
          </Link>
          <Link href="/phrases" className="inline-flex min-h-11 items-center underline underline-offset-4">
            급할 때 쓰는 중국어
          </Link>
        </p>
      </section>
    </main>
  );
}
