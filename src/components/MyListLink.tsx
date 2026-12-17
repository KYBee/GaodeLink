"use client";

import Link from "next/link";
import { BookmarkIcon } from "@/components/SaveButton";
import { useMyList } from "@/components/useMyList";

export default function MyListLink() {
  const { keys } = useMyList();
  return (
    <Link
      href="/list"
      className="inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--card)] px-3 text-sm md:px-3.5 font-bold transition hover:border-[color:var(--ring)]/60"
    >
      <BookmarkIcon filled={keys.length > 0} />
      {/* 아주 좁은 폰에서는 머리말 버튼이 한 줄에 들어가도록 글자를 숨기고 아이콘만 보인다(읽기 프로그램은 그대로 읽는다). */}
      <span className="max-[389px]:sr-only">내 리스트</span>
      {keys.length > 0 && <span>{keys.length}</span>}
    </Link>
  );
}
