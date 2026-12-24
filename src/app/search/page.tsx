import type { Metadata } from "next";
import Link from "next/link";
import SearchResults from "@/components/SearchResults";
import SiteHeader from "@/components/SiteHeader";
import { getSearchItems } from "@/lib/data";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "검색",
  description: "전체 도시의 장소를 한글이나 한자로 찾아 고덕지도에서 바로 엽니다.",
  alternates: { canonical: "/search" },
  // 검색어마다 내용이 달라 검색에 올리지 않는다.
  robots: { index: false, follow: true },
};

export default function SearchPage() {
  return (
    <main className="grid-overlay min-h-screen">
      <SiteHeader back={{ href: "/", label: "홈" }} hideSearch />
      <section className="container flex flex-col gap-3.5 pb-12 pt-3.5 md:pb-16 md:pt-8">
        <h1 className="sr-only">장소 검색</h1>
        <SearchResults items={getSearchItems()} />
        <p className="text-sm text-[color:var(--muted)]">
          <Link href="/#regions" className="inline-flex min-h-11 items-center underline underline-offset-4">
            도시에서 직접 고르기
          </Link>
        </p>
      </section>
    </main>
  );
}
