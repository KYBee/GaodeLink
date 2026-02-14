import Link from "next/link";
import { REGIONS } from "@/lib/constants";

export default function Home() {
  return (
    <main className="grid-overlay">
      <section className="container flex min-h-screen flex-col items-start justify-center gap-8 py-20">
        <div className="inline-flex items-center gap-3 rounded-full border border-[color:var(--ring)]/20 bg-white/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
          GaodeLink MVP
        </div>
        <div className="max-w-2xl space-y-4">
          <h1 className="font-[var(--font-display)] text-4xl font-semibold leading-tight md:text-6xl">
            고덕링크 지역 큐레이션
          </h1>
          <p className="text-base text-[color:var(--muted)] md:text-lg">
            도시를 고르면 대표 지점으로 바로 연결됩니다. 브랜드가
            연결되면 해당 도시 전체 지점도 함께 확인할 수 있습니다.
          </p>
        </div>
        <div className="grid w-full gap-4 md:grid-cols-2">
          {REGIONS.map((region) => (
            <Link
              key={region.id}
              href={`/${region.id}`}
              className="surface flex items-center justify-between gap-4 px-6 py-4 transition hover:-translate-y-1"
            >
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
                  {region.label_zh}
                </p>
                <h2 className="mt-2 text-xl font-semibold">
                  {region.label_ko}
                </h2>
                <p className="text-sm text-[color:var(--muted)]">
                  {region.tagline}
                </p>
              </div>
              <span className="rounded-full bg-[color:var(--point)] px-4 py-2 text-xs font-semibold text-white">
                시작
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
