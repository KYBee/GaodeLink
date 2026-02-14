import Link from "next/link";

export default function Home() {
  return (
    <main className="grid-overlay">
      <section className="container flex min-h-screen flex-col justify-center gap-10 py-16">
        <header className="space-y-4">
          <h1 className="font-[var(--font-display)] text-4xl font-semibold leading-tight md:text-6xl">
            고덕링크
          </h1>
          <p className="max-w-2xl text-base text-[color:var(--muted)] md:text-lg">
            고덕지도 사용 시 한자 타이핑이 어려워 만들어버린 사이트.
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          <Link
            href="/shanghai"
            className="surface flex items-center justify-between gap-4 px-6 py-5 transition-transform duration-200 hover:scale-[1.02] hover:shadow-[0_16px_32px_rgba(31,26,23,0.14)] hover:border-[color:var(--point)]/40"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
                Shanghai
              </p>
              <h2 className="mt-2 text-xl font-semibold">상하이</h2>
              <p className="text-sm text-[color:var(--muted)]">
                동방명주와 와이탄의 도시
              </p>
            </div>
            <span className="rounded-full border border-[color:var(--ring)]/15 px-4 py-2 text-xs font-semibold text-[color:var(--point)]">
              선택
            </span>
          </Link>
        </div>
      </section>
    </main>
  );
}
