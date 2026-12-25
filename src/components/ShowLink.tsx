"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { SHOW_FROM_KEY } from "@/lib/goBack";

/** 장소 상세의 '보여주기'. 누른 곳을 적어 두어, 보여주기 화면에서 닫으면 그 장소로 돌아온다. */
export default function ShowLink({ href, className, children }: { href: string; className: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={className}
      onClick={() => {
        try {
          window.sessionStorage.setItem(SHOW_FROM_KEY, window.location.pathname);
        } catch {
          // 저장이 막혀 있으면 닫기는 예전처럼 홈으로 간다.
        }
      }}
    >
      {children}
    </Link>
  );
}
