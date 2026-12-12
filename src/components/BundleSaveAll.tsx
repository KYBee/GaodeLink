"use client";

import { BookmarkIcon } from "@/components/SaveButton";
import { useMyList } from "@/components/useMyList";
import { missingKeys } from "@/lib/cityOverview";

interface BundleSaveAllProps {
  /** 묶음에 든 장소 키 ("region/slug") */
  placeKeys: string[];
  className?: string;
}

// "N곳 모두 내 리스트에 담기". 이미 다 담겼으면 눌리지 않는 완료 상태로 바뀐다.
export default function BundleSaveAll({ placeKeys, className = "" }: BundleSaveAllProps) {
  const { keys, addMany } = useMyList();
  const done = placeKeys.length > 0 && missingKeys(keys, placeKeys).length === 0;

  return (
    <button
      type="button"
      disabled={done}
      onClick={() => addMany(placeKeys)}
      className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-[1.5px] border-[color:var(--ink)] bg-[color:var(--ink)] px-6 text-base font-bold text-[color:var(--card)] transition hover:opacity-90 disabled:cursor-default disabled:opacity-70 ${className}`}
    >
      <BookmarkIcon filled={done} />
      {done ? "모두 담았어요" : `${placeKeys.length}곳 모두 내 리스트에 담기`}
    </button>
  );
}
