"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  ACCOUNT_ENABLED,
  parseAccountRecord,
  readLoginResult,
  readRawAccount,
  subscribeAccount,
  type AccountRecord,
  type LoginFailure,
} from "@/lib/accountClient";
import { browserStore, readSyncResult, readSyncResultOnServer, runSync, subscribeSync } from "@/lib/accountSync";
import { takeLoginReturn, type LoginReturn } from "@/lib/loginReturn";
import { addKeys } from "@/lib/mylist";
import type { SyncResult } from "@/lib/mylistSync";

/**
 * 로그인 창을 띄운 까닭. save: 계정 칸을 누름, share: 공유하려던 중,
 * blocked: 로그인했는데 쿠키가 저장되지 않는 브라우저
 */
export type LoginAsk = "save" | "share" | "blocked" | LoginFailure;

export interface AccountState {
  record: AccountRecord | null;
  /** 마지막으로 맞춘 결과. 아직 맞춰 보지 않았으면 null */
  sync: SyncResult | null;
  /** 카카오에서 막 돌아와 계정과 맞추는 중 */
  connecting: boolean;
  /** 처음 온 사람에게 만 14세 이상인지 묻는 창 */
  signUp: boolean;
  /** 잠깐 띄우는 한마디 */
  notice: string;
  setNotice(notice: string): void;
  clearNotice(): void;
  /** 로그인 창. null 이면 닫혀 있다. */
  ask: LoginAsk | null;
  setAsk(ask: LoginAsk | null): void;
  /** 가입 창을 닫는다. */
  closeSignUp(): void;
  /** 방금 로그인했다. 계정과 맞추고 결과를 안내한다. */
  connect(greeting: string): Promise<void>;
  /** 로그인하러 가기 전에 하던 일. 이어서 할 수 있게 화면에 띄운다. */
  pending: LoginReturn | null;
  closePending(): void;
}

const readRawOnServer = () => "";
const cleanUrl = () => window.history.replaceState(null, "", "/list");

/** 로그인한 적이 없는 사람의 브라우저는 서버를 부르지 않는다. */
export function useAccount(): AccountState {
  const raw = useSyncExternalStore(subscribeAccount, readRawAccount, readRawOnServer);
  const record = useMemo(() => parseAccountRecord(raw), [raw]);
  const sync = useSyncExternalStore(subscribeSync, readSyncResult, readSyncResultOnServer);
  const [connecting, setConnecting] = useState(false);
  const [signUp, setSignUp] = useState(false);
  const [notice, setNotice] = useState("");
  const [ask, setAsk] = useState<LoginAsk | null>(null);
  const [pending, setPending] = useState<LoginReturn | null>(null);

  const connect = useCallback(async (greeting: string) => {
    // 맞추기 전에 연결이 끊기면 새로고침으로 이어 갈 수 있게, 끝날 때까지 주소에 남겨 둔다.
    window.history.replaceState(null, "", "/list?login=ok");
    setConnecting(true);
    const result = await runSync();
    setConnecting(false);
    if (result.status !== "later") cleanUrl();
    if (result.status === "signed_out") {
      setAsk("blocked");
      return;
    }
    setNotice(connectNotice(greeting, result));
    // 맞추지 못했어도 하던 일은 이어서 할 수 있다. 공유 주소는 기기에 있는 값으로 만든다.
    const before = takeLoginReturn();
    if (before?.then === "save") {
      const { name, keys } = browserStore.readList();
      browserStore.writeList({ name, keys: addKeys(keys, before.keys) });
    }
    setPending(before);
  }, []);

  useEffect(() => {
    if (!ACCOUNT_ENABLED) return;
    const result = readLoginResult(window.location.search);
    if (result.signedIn) {
      void connect(result.notice);
      return;
    }
    // 가입을 마치거나 그만둘 때까지는 새로고침해도 이어지게 주소를 그대로 둔다.
    if (!result.signUp && new URLSearchParams(window.location.search).has("login")) cleanUrl();
    if (result.cancelled) takeLoginReturn();
    // 주소에서 한 번 읽어 화면에 옮기는 것이라 다시 그려도 된다.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNotice(result.notice);
    setSignUp(result.signUp);
    setAsk(result.failed);
  }, [connect]);

  const clearNotice = useCallback(() => setNotice(""), []);
  const closeSignUp = useCallback(() => {
    cleanUrl();
    setSignUp(false);
  }, []);
  const closePending = useCallback(() => {
    setPending(null);
    setNotice("");
  }, []);
  return {
    record,
    sync,
    connecting,
    signUp,
    notice,
    setNotice,
    clearNotice,
    ask,
    setAsk,
    closeSignUp,
    connect,
    pending,
    closePending,
  };
}

function connectNotice(greeting: string, result: SyncResult): string {
  if (result.status === "synced" && result.added > 0) {
    return `${greeting} 이 기기에 담아 둔 ${result.added}곳도 계정에 저장했어요.`;
  }
  if (result.status === "later") {
    return `${greeting} 연결이 불안정해서 리스트는 아직 못 맞췄어요. 새로고침하면 다시 맞춰요.`;
  }
  return greeting;
}
