"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { mustLogIn } from "@/lib/accountClient";
import {
  addMany as addManyToList,
  parseStoredList,
  readRawList,
  subscribeMyList,
  toggleKey,
  writeList,
  type AddManyResult,
} from "@/lib/mylist";
import { askLoginToSave } from "@/lib/saveLogin";

const getServerSnapshot = () => "";

export function useMyList() {
  // 문자열 스냅숏을 쓰면 값이 같을 때 리렌더가 일어나지 않는다.
  const raw = useSyncExternalStore(subscribeMyList, readRawList, getServerSnapshot);
  const keys = useMemo(() => parseStoredList(raw), [raw]);

  const toggle = useCallback((key: string) => {
    const current = parseStoredList(readRawList());
    // 빼는 것은 언제나 로그인 없이 된다.
    if (!current.includes(key) && mustLogIn("save")) return askLoginToSave([key]);
    writeList(toggleKey(current, key));
  }, []);
  /** 담은 결과를 돌려준다. 로그인 안내로 넘겼으면(아무것도 담지 않음) null. 결과를 쓰지 않아도 된다. */
  const addMany = useCallback((extra: string[]): AddManyResult | null => {
    if (mustLogIn("save")) {
      askLoginToSave(extra);
      return null;
    }
    return addManyToList(extra);
  }, []);
  const has = useCallback((key: string) => keys.includes(key), [keys]);

  return { keys, has, toggle, addMany };
}
