"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { mustLogInToSave } from "@/lib/accountClient";
import { MY_LIST_MAX } from "@/lib/mylist";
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

/** 담은 뒤 잠깐 뜨는 알림. 글 중간처럼 머리말의 '내 리스트' 숫자가 화면 밖일 때도 담긴 걸 알 수 있게 한다. */
export function SaveToast({ text, onDone, showLink = true }: { text: string; onDone: () => void; showLink?: boolean }) {
  useEffect(() => {
    if (!text) return;
    const timer = window.setTimeout(onDone, 2600);
    return () => window.clearTimeout(timer);
  }, [text, onDone]);
  if (!text) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-[calc(7.5rem+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl bg-[color:var(--ink)] px-4 py-3 text-sm font-bold text-[color:var(--card)] shadow-lg md:bottom-8"
    >
      <span className="min-w-0">{text}</span>
      {showLink && (
        <Link href="/list" prefetch={false} className="inline-flex min-h-9 shrink-0 items-center underline underline-offset-4">
          내 리스트 보기
        </Link>
      )}
    </div>
  );
}

/** 리스트가 가득 찼을 때(100곳) 알림 문구 */
export const LIST_FULL_TEXT = `리스트에는 ${MY_LIST_MAX}곳까지 담을 수 있어요. 안 갈 곳을 빼고 다시 담아 주세요.`;

export default function SaveButton({ placeKey, placeName, className = "", iconOnly = false }: SaveButtonProps) {
  const { keys, has, toggle } = useMyList();
  const saved = has(placeKey);
  const [toast, setToast] = useState("");
  const clearToast = useCallback(() => setToast(""), []);

  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={saved ? `${placeName} 내 리스트에서 빼기` : `${placeName} 내 리스트에 담기`}
        onClick={() => {
          // 가득 찼으면 담기지 않는데 '담았어요'가 뜨면 안 된다.
          if (!saved && keys.length >= MY_LIST_MAX) {
            setToast(LIST_FULL_TEXT);
            return;
          }
          setToast(saved || mustLogInToSave() ? "" : `${placeName} 담았어요`);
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
      <SaveToast text={toast} onDone={clearToast} showLink={toast !== LIST_FULL_TEXT} />
    </>
  );
}
