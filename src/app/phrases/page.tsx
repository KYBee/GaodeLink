import type { Metadata } from "next";
import PhraseBoard from "@/components/PhraseBoard";
import SiteHeader from "@/components/SiteHeader";
import { PHRASE_GROUPS } from "@/lib/phrases";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "급할 때 쓰는 중국어: 누르면 화면 가득 크게 나와요",
  description:
    "중국 여행에서 바로 쓰는 중국어. '안 맵게 해 주세요', '고수 빼 주세요', '건너편에 내려 주세요', '깎아 주세요' 같은 한국어 문장을 누르면 점원이나 기사님께 보여 줄 중국어가 크게 나와요.",
  path: "/phrases",
});

export default function PhrasesPage() {
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <article className="container max-w-2xl space-y-8 py-8 md:py-12">
        <header className="space-y-3">
          <p className="text-sm font-bold text-[color:var(--accent-text)]">준비·실용</p>
          <h1 className="text-[28px] font-black leading-tight tracking-tight md:text-4xl">급할 때 쓰는 중국어</h1>
          <p className="text-[15px] leading-relaxed text-[color:var(--muted)] md:text-base">
            하고 싶은 말을 누르면 중국어가 화면 가득 크게 나와요. 말로 하기 어려우면 그 화면을 점원이나 기사님께
            보여 주면 돼요. 읽는 법도 나오고 소리도 들을 수 있어요.
          </p>
        </header>
        <PhraseBoard groups={PHRASE_GROUPS} />
      </article>
    </main>
  );
}
