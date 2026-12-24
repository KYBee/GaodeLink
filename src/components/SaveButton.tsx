"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useMyList } from "@/components/useMyList";

interface SaveButtonProps {
  placeKey: string;
  placeName: string;
  className?: string;
  /** 좁은 줄(공유받은 리스트의 폰 화면)에서는 글자 없이 책갈피만 보인다. 읽기 프로그램은 이름을 그대로 읽는다. */
  iconOnly?: boolean;
}

export function BookmarkIcon({ filled, size = 18 }: { filled: boolean; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      className="shrink-0"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M6 4h12v17l-6-4-6 4z" />
    </svg>
  );
}

export default function SaveButton({ placeKey, placeName, className = "", iconOnly = false }: SaveButtonProps) {
  const { has, toggle } = useMyList();
  const saved = has(placeKey);
  // 글 중간처럼 머리말의 '내 리스트' 숫자가 화면 밖이면 담긴 걸 알기 어려워서 잠깐 알려 준다.
  const [toast, setToast] = useState(false);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(false), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? `${placeName} 내 리스트에서 빼기` : `${placeName} 내 리스트에 담기`}
        onClick={() => {
          setToast(!saved);
          toggle(placeKey);
        }}
        // 글자 없는 버튼은 좌우 여백을 두지 않는다. 여백(px-4)이 남으면 44px 버튼 안에서 그림이 9px로 줄어든다.
        className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] ${iconOnly ? "px-0" : "px-4"} text-[15px] font-bold transition ${
          saved
            ? "border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--card)]"
            : "border-[color:var(--ring)]/30 bg-transparent text-[color:var(--ink)] hover:border-[color:var(--ring)]/60"
        } ${className}`}
      >
        <BookmarkIcon filled={saved} size={iconOnly ? 20 : 18} />
        {!iconOnly && (saved ? "담김" : "담기")}
      </button>
      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-[calc(7.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl bg-[color:var(--ink)] px-4 py-3 text-sm font-bold text-[color:var(--card)] shadow-lg md:bottom-8"
        >
          <span className="min-w-0 truncate">{placeName} 담았어요</span>
          <Link href="/list" prefetch={false} className="inline-flex min-h-9 shrink-0 items-center underline underline-offset-4">
            내 리스트 보기
          </Link>
        </div>
      )}
    </>
  );
}
