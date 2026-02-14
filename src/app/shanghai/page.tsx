import { CATEGORIES } from "@/lib/constants";
import { publishedPlaces } from "@/lib/data";
import SearchEntry from "@/components/SearchEntry";
import CategoryTabs from "@/components/CategoryTabs";

export default function ShanghaiPage() {
  return (
    <main className="grid-overlay">
      <section className="container space-y-8 py-12">
        <header className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
            Shanghai · 上海
          </p>
          <h1 className="font-[var(--font-display)] text-3xl font-semibold md:text-5xl">
            상하이 POI 큐레이션
          </h1>
          <p className="max-w-2xl text-sm text-[color:var(--muted)] md:text-base">
            카테고리를 고르거나 검색해서 대표 POI 상세로 바로 이동하세요.
          </p>
        </header>

        <CategoryTabs active="travel" />

        <SearchEntry
          places={publishedPlaces}
          categories={CATEGORIES.map((category) => category.id)}
        />
      </section>
    </main>
  );
}
