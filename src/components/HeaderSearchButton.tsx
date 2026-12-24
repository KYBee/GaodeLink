"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 폰 머리말의 검색 버튼. 홈과 검색 화면에는 큰 검색창이 이미 있어서 숨긴다. */
export default function HeaderSearchButton() {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/search") return null;
  return (
    <Link
      href="/search"
      prefetch={false}
      aria-label="장소 검색"
      className="flex size-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ring)]/30 transition hover:border-[color:var(--ring)]/60 md:hidden"
    >
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4.5 4.5" />
      </svg>
    </Link>
  );
}
