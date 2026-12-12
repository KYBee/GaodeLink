import Link from "next/link";
import Logo from "@/components/Logo";
import MyListLink from "@/components/MyListLink";
import ThemeToggle from "@/components/ThemeToggle";

export default function SiteHeader() {
  return (
    <nav
      aria-label="사이트 이동"
      className="container flex items-center justify-between gap-3 pt-6"
    >
      <Link href="/" className="flex min-h-11 items-center gap-2 text-base font-black">
        <Logo className="h-6 w-6 shrink-0" />
        고덕링크
      </Link>
      <div className="flex items-center gap-2">
        <Link
          href="/#regions"
          className="hidden min-h-11 items-center rounded-full px-3 text-sm font-bold text-[color:var(--muted)] transition hover:text-[color:var(--ink)] sm:inline-flex"
        >
          도시 선택
        </Link>
        <Link
          href="/blog"
          className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-bold text-[color:var(--muted)] transition hover:text-[color:var(--ink)]"
        >
          블로그
        </Link>
        <ThemeToggle />
        <MyListLink />
      </div>
    </nav>
  );
}
