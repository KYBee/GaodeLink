"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { mustLogInToSave } from "@/lib/accountClient";
import {
  addKeys,
  parseStoredList,
  readRawList,
  subscribeMyList,
  toggleKey,
  writeList,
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
    if (!current.includes(key) && mustLogInToSave()) return askLoginToSave([key]);
    writeList(toggleKey(current, key));
  }, []);
  const addMany = useCallback((extra: string[]) => {
    if (mustLogInToSave()) return askLoginToSave(extra);
    writeList(addKeys(parseStoredList(readRawList()), extra));
  }, []);
  const has = useCallback((key: string) => keys.includes(key), [keys]);

  return { keys, has, toggle, addMany };
}
