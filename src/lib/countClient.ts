// 방문·공유·받은 링크 열기를 서버에 알린다. 이 브라우저를 알아볼 수 있는 값(번호·쿠키)은 보내지 않는다.
// 세지 못해도 화면에는 아무 일도 없다. 이 함수는 오류를 밖으로 내지 않는다.
import {
  isCountSource,
  nextCountState,
  parseCountState,
  sourceOf,
  type CountKind,
  type CountSource,
  type CountState,
  type FirstTime,
} from "./counts";
import { features } from "./features";
import { koreaDay } from "./openDate";

/** 종류마다 마지막으로 센 한국 날짜. 예: {"visit":"2027-01-05"} */
export const COUNT_STATE_KEY = "gaodelink:count:v1";
/** 이 탭에서 이미 센 종류(visit, open). 예: ["visit"] */
export const COUNT_TAB_KEY = "gaodelink:count-tab:v1";
/** 운영자가 자기 브라우저를 빼는 스위치. "1"이면 세지 않는다. */
export const COUNT_SKIP_KEY = "gaodelink:count-skip";
export const COUNT_ENDPOINT = "/api/public/count";

/** 탭 하나에 한 번만 세는 종류. 공유는 할 때마다 센다. */
const ONCE_PER_TAB: ReadonlySet<CountKind> = new Set<CountKind>(["visit", "open"]);
/** sessionStorage 가 막힌 브라우저에서도 같은 화면 안에서는 한 번만 세려고 둔다. */
const countedThisPage = new Set<CountKind>();

const BOT = /bot\b|crawl|spider|slurp|lighthouse|headless|pagespeed|prerender/i;

function local(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function session(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function read(store: Storage | null, key: string): string | null {
  try {
    return store?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** 적고 다시 읽어 같으면 true. 오류 없이 저장을 건너뛰는 브라우저가 있다. */
function write(store: Storage | null, key: string, value: string | null): boolean {
  if (!store) return false;
  try {
    if (value === null) store.removeItem(key);
    else store.setItem(key, value);
    return store.getItem(key) === value;
  } catch {
    return false;
  }
}

export function readCountSkip(): boolean {
  return typeof window !== "undefined" && read(local(), COUNT_SKIP_KEY) === "1";
}

export function writeCountSkip(skip: boolean): void {
  if (typeof window === "undefined") return;
  write(local(), COUNT_SKIP_KEY, skip ? "1" : null);
}

/** 검색 로봇, 자동 시험 브라우저 */
export function isAutomated(): boolean {
  if (typeof navigator === "undefined") return true;
  const userAgent = navigator.userAgent ?? "";
  // CUBOT 이라는 휴대폰 이름이 bot 으로 끝나서 따로 뺀다.
  return navigator.webdriver === true || (BOT.test(userAgent) && !/cubot/i.test(userAgent));
}

function readTab(): CountKind[] {
  try {
    const saved: unknown = JSON.parse(read(session(), COUNT_TAB_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((kind): kind is CountKind => ONCE_PER_TAB.has(kind)) : [];
  } catch {
    return [];
  }
}

function markTab(kind: CountKind, counted: boolean): void {
  if (counted) countedThisPage.add(kind);
  else countedThisPage.delete(kind);
  const kinds = new Set(readTab());
  if (counted) kinds.add(kind);
  else kinds.delete(kind);
  write(session(), COUNT_TAB_KEY, JSON.stringify([...kinds]));
}

/**
 * 보내기 전에 오늘 날짜를 적는다(보내는 중에 화면을 떠나도 같은 날 두 번 '처음'이 되지 않게).
 * 적지 못하는 브라우저는 '처음'으로 보내지 않는다. 보내면 열 때마다 새 브라우저로 세진다.
 */
function markDay(kind: CountKind, today: string): { first: FirstTime; previous: CountState; wrote: boolean } {
  const store = local();
  const previous = parseCountState(read(store, COUNT_STATE_KEY));
  const next = nextCountState(previous, kind, today);
  const wrote = write(store, COUNT_STATE_KEY, JSON.stringify(next.state));
  return { first: wrote ? next.first : "no", previous, wrote };
}

/** 서버에 닿지 못했으면 적은 날짜를 되돌린다. 그사이 다른 탭이 고친 값은 건드리지 않는다. */
function unmarkDay(kind: CountKind, today: string, previous: CountState): void {
  const store = local();
  const current = parseCountState(read(store, COUNT_STATE_KEY));
  if (current[kind] !== today) return;
  const restored: CountState = { ...current };
  if (previous[kind]) restored[kind] = previous[kind];
  else delete restored[kind];
  write(store, COUNT_STATE_KEY, JSON.stringify(restored));
}

/**
 * 한 번 센다. 기능 스위치가 꺼졌거나, 로봇·자동 시험이거나, 운영자가 뺀 브라우저면 아무것도 하지 않는다.
 * source 를 주지 않으면 지금 주소와 앞 화면으로 고른다.
 */
export async function count(kind: CountKind, { source }: { source?: CountSource } = {}): Promise<void> {
  try {
    if (typeof window === "undefined" || !features.counting()) return;
    if (isAutomated() || readCountSkip()) return;

    const oncePerTab = ONCE_PER_TAB.has(kind);
    if (oncePerTab) {
      if (countedThisPage.has(kind) || readTab().includes(kind)) return;
      markTab(kind, true);
    }

    const today = koreaDay();
    const { first, previous, wrote } = markDay(kind, today);
    const from = isCountSource(source)
      ? source
      : sourceOf({ url: window.location.href, referrer: document.referrer, userAgent: navigator.userAgent });

    let reached = false;
    try {
      const response = await fetch(COUNT_ENDPOINT, {
        method: "POST",
        credentials: "omit",
        keepalive: true,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, source: from, first }),
      });
      // 4xx 는 서버가 받고 거절한 것이라 다시 보내도 같다. 5xx 만 닿지 못한 것으로 본다.
      reached = response.status < 500;
    } catch {
      reached = false;
    }
    if (reached) return;
    if (wrote) unmarkDay(kind, today, previous);
    if (oncePerTab) markTab(kind, false);
  } catch {
    // 세지 못해도 화면은 그대로다.
  }
}
