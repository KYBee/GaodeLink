// 브라우저에서 mylistSync 를 돌리는 곳. 탭이 여러 개여도 한 번에 하나만 돌고, 마지막 결과를 화면에 알려 준다.
import { callApi, parseAccountRecord, readRawAccount, writeAccount, type Me } from "./accountClient";
import { parseStoredList, readListName, readRawList, writeList, writeListName } from "./mylist";
import { syncList, type SyncApi, type SyncChoice, type SyncResult, type SyncStore } from "./mylistSync";

export const browserStore: SyncStore = {
  readList: () => ({ name: readListName(), keys: parseStoredList(readRawList()) }),
  writeList: ({ name, keys }) => {
    writeListName(name);
    writeList(keys);
  },
  readRecord: () => parseAccountRecord(readRawAccount()),
  writeRecord: writeAccount,
};

const api: SyncApi = {
  me: () => callApi<Me>("GET", "/api/me"),
  save: (list) => callApi<{ version: number }>("PUT", "/api/list", list),
};

let lastResult: SyncResult | null = null;
let queue: Promise<unknown> = Promise.resolve();
const listeners = new Set<() => void>();

function setResult(result: SyncResult | null): void {
  lastResult = result;
  listeners.forEach((listener) => listener());
}

export const readSyncResult = () => lastResult;
export const readSyncResultOnServer = () => null;

export function subscribeSync(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function runSync(choice?: SyncChoice): Promise<SyncResult> {
  const work = async () => {
    const result = await syncList(browserStore, api, choice);
    setResult(result);
    return result;
  };
  // navigator.locks 가 없는 브라우저에서도 이 탭 안에서는 차례로 돈다. 다른 탭과 겹치면 서버가 409 로 알려 준다.
  const next = queue.then(async (): Promise<SyncResult> => {
    return navigator.locks ? await navigator.locks.request("gaodelink:sync", work) : await work();
  });
  queue = next.catch(() => {});
  return next;
}

/** 로그아웃하거나 탈퇴한 뒤. 이 기기를 로그인한 적 없는 상태로 되돌린다. */
export function forgetAccount(): void {
  writeAccount(null);
  setResult(null);
}
