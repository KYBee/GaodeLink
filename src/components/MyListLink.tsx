"use client";

import Link from "next/link";
import { BookmarkIcon } from "@/components/SaveButton";
import { useMyList } from "@/components/useMyList";

export default function MyListLink() {
  const { keys } = useMyList();
  return (
    // 내 리스트 화면은 장소 전체 목록을 품고 있어서(약 200KB) 화면마다 미리 받지 않는다.
    <Link
      prefetch={false}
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
