import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/SiteHeader";
import { getAllCardNews, getCardNews } from "@/lib/cardnews";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return getAllCardNews().map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const item = getCardNews((await params).slug);
  if (!item) return {};
  const [first] = item.slides;
  return buildPageMetadata({
    title: item.title,
    description: item.description,
    path: `/cardnews/${item.slug}`,
    image: { url: first.src, width: 1080, height: 1350, alt: first.alt },
  });
}

const CTA =
  "flex min-h-12 items-center justify-center rounded-2xl bg-[color:var(--point-strong)] px-5 text-base font-bold text-white";

export default async function CardNewsPage({ params }: { params: Promise<{ slug: string }> }) {
  const item = getCardNews((await params).slug);
  if (!item) notFound();
  return (
    <main className="grid-overlay">
      <SiteHeader back={{ href: "/cardnews", label: "카드뉴스" }} />
      <article className="container max-w-xl space-y-5 py-8 md:py-12">
        <header className="space-y-3">
          <p className="text-sm font-bold text-[color:var(--accent-text)]">카드뉴스</p>
          <h1 className="text-[26px] font-black leading-tight tracking-tight md:text-[34px]">{item.title}</h1>
          <p className="text-[15px] leading-relaxed text-[color:var(--muted)]">{item.description}</p>
          {/* 인스타에서 카드를 이미 보고 온 사람이 장소부터 받을 수 있게 맨 위에도 둔다. */}
          {item.link && (
            <Link href={item.link.href} className={CTA}>
              {item.link.label}
            </Link>
          )}
        </header>
        <ol className="space-y-4">
          {item.slides.map((slide, index) => (
            <li key={slide.src}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slide.src}
                alt={slide.alt}
                width={1080}
                height={1350}
                loading={index === 0 ? "eager" : "lazy"}
                className="h-auto w-full rounded-2xl"
              />
            </li>
          ))}
        </ol>
        {item.link && (
          <Link href={item.link.href} className={CTA}>
            {item.link.label}
          </Link>
        )}
        <p className="text-center">
          <Link href="/" className="inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4">
            다른 도시 장소도 보기
          </Link>
        </p>
      </article>
    </main>
  );
}
