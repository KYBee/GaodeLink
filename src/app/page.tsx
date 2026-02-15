import Link from "next/link";
import Logo from "@/components/Logo";
import { getRegionDirectoryCards } from "@/lib/data";

export default function Home() {
  const regions = getRegionDirectoryCards();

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

        <div className="grid gap-4 md:grid-cols-2">
          {regions.map((region) => (
            <Link
              key={region.id}
              href={`/${region.id}/travel`}
              className="surface relative flex min-w-0 items-center justify-between gap-4 overflow-hidden px-5 py-5 transition-transform duration-200 hover:scale-[1.02] hover:shadow-[0_16px_32px_rgba(31,26,23,0.14)] hover:border-[color:var(--point)]/40 md:px-6 md:py-6"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
                  {region.id}
                </p>
                <h2 className="mt-2 break-words text-xl font-semibold">
                  {region.label_ko}
                </h2>
                <p className="text-sm text-[color:var(--muted)]">
                  {region.tagline}
                </p>
              </div>
              <span className="pointer-events-none absolute bottom-4 right-6 text-5xl font-semibold text-[color:var(--point)]/20">
                {region.label_zh}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
