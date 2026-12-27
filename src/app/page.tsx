import Link from "next/link";
import HeaderSearch from "@/components/HeaderSearch";
import SiteHeader from "@/components/SiteHeader";
import { getRegionDirectoryCards, publishedPlaces } from "@/lib/data";
import { readPrivacySettings } from "@/lib/privacy";
import { countByRegion } from "@/lib/searchView";

const STEPS = [
  { title: "도시와 장소 고르기", body: "여행지·맛집·마트·쇼핑에서 찾거나 바로 검색" },
  { title: "‘지도 열기’ 누르기", body: "한자를 입력할 필요가 없어요" },
  { title: "고덕지도에서 확인", body: "폰은 앱으로, PC는 웹으로 열려요" },
];

const CARD = "rounded-[18px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] md:rounded-[20px]";

export default function Home() {
  const counts = countByRegion(publishedPlaces);
  const regions = getRegionDirectoryCards().map((region) => ({
    ...region,
    count: counts[region.id] ?? 0,
  }));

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

        <div id="regions" className="grid scroll-mt-6 grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
          {regions.map((region) => (
            // 도시 15곳을 모두 미리 받으면 홈에서만 1MB 가까이 더 받는다. 누를 때 받는다.
            <Link
              key={region.id}
              prefetch={false}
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
          {!readPrivacySettings(process.env).draft && (
            <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">
              개인정보 처리방침
            </Link>
          )}
        </p>
      </section>
    </main>
  );
}
