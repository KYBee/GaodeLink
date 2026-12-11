import Link from "next/link";
import HomeExplorer from "@/components/HomeExplorer";
import Logo from "@/components/Logo";
import { CATEGORY_LABELS, REGION_LABELS } from "@/lib/constants";
import { getRegionDirectoryCards, publishedPlaces } from "@/lib/data";
import { placeCanonicalPath } from "@/lib/seo";

const STEPS = [
  { title: "도시와 장소 고르기", body: "여행지·식당·마트에서 찾거나 바로 검색" },
  { title: "‘지도 열기’ 누르기", body: "한자를 입력할 필요가 없어요" },
  { title: "고덕지도에서 확인", body: "고덕지도 앱에서 검색 결과가 열려요" },
];

export default function Home() {
  const regions = getRegionDirectoryCards().map((region) => ({
    ...region,
    count: publishedPlaces.filter((place) => place.region === region.id).length,
  }));

  const items = publishedPlaces.map((place) => ({
    id: place.id,
    href: placeCanonicalPath(place),
    name_ko: place.name_ko,
    name_zh: place.name_zh,
    tags: place.tags,
    context: `${REGION_LABELS[place.region] ?? place.region} · ${CATEGORY_LABELS[place.category]}`,
  }));

  return (
    <main className="grid-overlay">
      <section className="container flex min-h-screen flex-col justify-center gap-10 py-16">
        <header className="space-y-4">
          <div className="flex items-center gap-3">
            <h1 className="font-[var(--font-display)] text-4xl font-semibold leading-tight md:text-6xl">
              고덕링크
            </h1>
            <Logo className="h-10 w-10 shrink-0" />
          </div>
          <p className="max-w-2xl text-base text-[color:var(--muted)] md:text-lg">
            고덕지도 사용 시 한자 타이핑이 어려워 만들어버린 사이트.
          </p>
        </header>

        <ol className="surface grid gap-3 px-5 py-4 md:grid-cols-3 md:gap-6">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex items-baseline gap-3">
              <span className="text-sm font-semibold text-[color:var(--point)]">
                {index + 1}
              </span>
              <span className="min-w-0 text-sm">
                <span className="font-semibold">{step.title}</span>
                <span className="text-xs text-[color:var(--muted)]">
                  {" · "}
                  {step.body}
                </span>
              </span>
            </li>
          ))}
        </ol>

        <p className="-mt-6 text-sm">
          <Link href="/guide" className="font-bold underline underline-offset-4">
            고덕지도가 처음이라면: 사용법 보기
          </Link>
        </p>

        <HomeExplorer regions={regions} items={items} />
      </section>
    </main>
  );
}
