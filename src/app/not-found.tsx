import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid-overlay">
      <section className="container flex min-h-screen items-center justify-center py-16">
        <div className="surface relative w-full max-w-lg overflow-hidden rounded-3xl p-8 text-left shadow-[0_18px_40px_rgba(31,26,23,0.12)]">
          <span className="pointer-events-none absolute right-6 top-4 text-7xl font-semibold text-[color:var(--point)]/15">
            404
          </span>
          <div className="relative space-y-4">
            <h1 className="text-2xl font-semibold md:text-3xl">
              페이지를 찾을 수 없어요
            </h1>
            <p className="text-sm text-[color:var(--muted)] md:text-base">
              주소가 잘못됐거나, 삭제된 페이지일 수 있어요.
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className="inline-flex rounded-full border border-[color:var(--ring)]/30 px-5 py-3 text-sm font-semibold text-[color:var(--ink)] hover:border-[color:var(--point)]/40"
              >
                홈으로 가기
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
