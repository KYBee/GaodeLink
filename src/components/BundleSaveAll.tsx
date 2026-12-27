"use client";

import { useCallback, useState } from "react";
import { BookmarkIcon, SaveToast } from "@/components/SaveButton";
import { useMyList } from "@/components/useMyList";
import { missingKeys } from "@/lib/cityOverview";
import { mustLogInToSave } from "@/lib/accountClient";
import { MY_LIST_MAX } from "@/lib/mylist";

interface BundleSaveAllProps {
  /** 묶음에 든 장소 키 ("region/slug") */
  placeKeys: string[];
  className?: string;
}

// "N곳 모두 내 리스트에 담기". 이미 다 담겼으면 눌리지 않는 완료 상태로 바뀐다.
export default function BundleSaveAll({ placeKeys, className = "" }: BundleSaveAllProps) {
  const { keys, addMany } = useMyList();
  const done = placeKeys.length > 0 && missingKeys(keys, placeKeys).length === 0;
  const [toast, setToast] = useState("");
  const clearToast = useCallback(() => setToast(""), []);

  const handleClick = () => {
    const missing = missingKeys(keys, placeKeys);
    const room = Math.max(0, MY_LIST_MAX - keys.length);
    const added = Math.min(missing.length, room);
    addMany(placeKeys);
    // 담기에 로그인을 받는 설정이면 로그인 창이 대신 뜨므로 알리지 않는다.
    if (mustLogInToSave()) return;
    // 리스트가 100곳을 넘으면 뒤의 곳은 담기지 않으니, 몇 곳이 빠졌는지 알린다.
    setToast(
      added === missing.length
        ? `${added}곳 담았어요`
        : `${added}곳만 담았어요. 리스트에는 ${MY_LIST_MAX}곳까지 담을 수 있어서 ${missing.length - added}곳은 빠졌어요.`
    );
  };

  return (
    <>
    <button
      type="button"
      disabled={done}
      onClick={handleClick}
      className={`inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-[1.5px] border-[color:var(--ink)] bg-[color:var(--ink)] px-6 text-base font-bold text-[color:var(--card)] transition hover:opacity-90 disabled:cursor-default disabled:opacity-70 ${className}`}
    >
      <BookmarkIcon filled={done} />
      {done ? "모두 담았어요" : `${placeKeys.length}곳 모두 내 리스트에 담기`}
    </button>
    <SaveToast text={toast} onDone={clearToast} />
    </>
  );
}
