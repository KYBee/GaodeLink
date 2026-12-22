"use client";

import { useEffect } from "react";
import { readRawAccount } from "@/lib/accountClient";
import { browserStore, runSync } from "@/lib/accountSync";
import { subscribeMyList } from "@/lib/mylist";
import { hasUnsavedChanges } from "@/lib/mylistSync";

/** 이름은 글자마다 저장되므로 잠깐 기다렸다가 한 번에 보낸다. */
const WAIT_MS = 2000;

/** 로그인한 기기에서만 리스트를 계정과 맞춘다. 화면에는 아무것도 그리지 않는다. */
export default function AccountSync() {
  useEffect(() => {
    let timer: number | undefined;
    // 로그인한 적이 없는 브라우저는 여기서 멈춰 서버를 부르지 않는다.
    const sync = () => {
      if (readRawAccount()) void runSync().catch(() => {});
    };
    const syncWhenVisible = () => {
      if (document.visibilityState === "visible") sync();
    };
    const syncSoon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        // 맞추면서 기기에 쓴 것 때문에 다시 돌지 않게, 올릴 것이 있을 때만 보낸다.
        if (hasUnsavedChanges(browserStore)) sync();
      }, WAIT_MS);
    };

    sync();
    const unsubscribe = subscribeMyList(syncSoon);
    document.addEventListener("visibilitychange", syncWhenVisible);
    window.addEventListener("online", sync);
    return () => {
      window.clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", syncWhenVisible);
      window.removeEventListener("online", sync);
    };
  }, []);

  return null;
}
