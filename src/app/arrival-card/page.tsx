import type { Metadata } from "next";
import ArrivalCardGuide from "@/components/ArrivalCardGuide";
import SiteHeader from "@/components/SiteHeader";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "중국 입국신고서 온라인 작성법: 항목별로 뭘 고르는지",
  description:
    "중국 온라인 입국신고서(Arrival Card)를 칸마다 무엇을 고르고 적는지 정리했어요. 항공권·숙소 캡처를 올리면 편명, 날짜, 숙소 주소를 폰 안에서만 읽어 채워 줘요.",
  path: "/arrival-card",
});

const SOURCES: Array<[string, string]> = [
  ["국가이민관리국: 공식 입국신고서 사이트와 가짜 사이트 주의 (2025.12.5)", "https://en.nia.gov.cn/n147418/n147463/c191530/content.html"],
  ["주시카고 중국 총영사관: 온라인 입국신고서 시행 안내 (2025.12)", "https://chicago.china-consulate.gov.cn/eng/zytz_0/202512/t20251204_11767048.htm"],
  ["코리아중앙데일리: 한국인 30일 무비자 2028년 말까지 연장 (2026.12.1)", "https://www.koreajoongangdaily.com/korea/china-extends-visafree-entry-for-koreans-allowing-30day-stays-through-end-of-2028/13000768"],
  ["Trip.com: China Entry Card Online (72시간 전부터 작성)", "https://www.trip.com/guide/arrival/china-entry-card-online.html"],
  ["요모매거진: 2026 중국 온라인 입국신고서 화면별 작성법", "https://yomolabs.kr/2026-china-arrival-card-qr"],
];

export default function ArrivalCardPage() {
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <article className="container max-w-2xl space-y-10 py-8 md:py-12">
        <header className="space-y-3">
          <p className="text-sm font-bold text-[color:var(--accent-text)]">준비·실용</p>
          <h1 className="text-[28px] font-black leading-tight tracking-tight md:text-4xl">
            중국 입국신고서, 칸마다 이렇게 쓰면 돼요
          </h1>
          <p className="text-[15px] leading-relaxed text-[color:var(--muted)] md:text-base">
            중국에 들어갈 때 쓰는 입국신고서(입국카드)는 2025년 11월 20일부터 온라인으로 미리 낼 수 있어요. 미리
            내고 받은 QR을 입국 심사 때 보여 주면 비행기 안이나 공항에서 종이 카드를 쓸 필요가 없어요.
          </p>
          <ul className="list-disc space-y-1 pl-5 text-[15px] leading-relaxed text-[color:var(--body-text)]">
            <li>한국 일반 여권은 2028년 12월 31일까지 최장 30일 무비자예요.</li>
            <li>도착 72시간 전부터 쓸 수 있어요. 너무 일찍 쓰지 말고 출발 2~3일 전에 써요.</li>
            <li>공식 사이트, NIA 12367 앱, 위챗·알리페이 미니프로그램 모두 무료예요.</li>
          </ul>
          <p className="text-xs text-[color:var(--muted)]">2026년 12월 기준</p>
        </header>

        <ArrivalCardGuide />

        <footer className="space-y-2 border-t border-[color:var(--ring)]/10 pt-6 text-sm text-[color:var(--muted)]">
          <p className="font-bold">참고한 자료</p>
          <ul className="space-y-1">
            {SOURCES.map(([label, href]) => (
              <li key={href}>
                <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </footer>
      </article>
    </main>
  );
}
