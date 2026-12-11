import Link from "next/link";
import Logo from "@/components/Logo";

export default function SiteHeader() {
  return (
    <nav
      aria-label="사이트 이동"
      className="container flex items-center justify-between pt-6"
    >
      <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
        <Logo className="h-6 w-6 shrink-0" />
        고덕링크
      </Link>
      <Link
        href="/#regions"
        className="rounded-full border border-[color:var(--ring)]/20 px-3 py-1.5 text-xs font-semibold text-[color:var(--muted)] transition hover:border-[color:var(--ring)]/40"
      >
        도시 선택
      </Link>
    </nav>
  );
}
