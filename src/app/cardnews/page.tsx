import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { getAllCardNews } from "@/lib/cardnews";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "카드뉴스: 중국 여행 한마디",
  description: "인스타그램 @gaodelink에 올리는 중국 여행 카드뉴스. 식당에서 점원에게 보여 주는 중국어 한마디를 저장해 두고 꺼내 보세요.",
  path: "/cardnews",
});

export default function CardNewsIndexPage() {
  const items = getAllCardNews();
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <section className="container space-y-6 py-8 md:py-12">
        <div className="space-y-2">
          <h1 className="text-[28px] font-black tracking-tight md:text-4xl">카드뉴스</h1>
          <p className="text-[15px] text-[color:var(--muted)]">인스타그램 @gaodelink에 올린 카드뉴스를 여기서도 볼 수 있어요.</p>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((item) => (
            <li key={item.slug}>
              <Link
                href={`/cardnews/${item.slug}`}
                className="flex h-full flex-col gap-2 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-2.5 pb-4"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.slides[0].src} alt="" loading="lazy" className="aspect-[4/5] w-full rounded-xl object-cover" />
                <span className="px-1 text-[15px] font-bold leading-snug">{item.title}</span>
                <span className="px-1 text-[13px] text-[color:var(--muted)]">{item.slides.length}장</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
