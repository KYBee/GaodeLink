// 방문과 공유를 서버에 알린다. 이 브라우저를 알아볼 수 있는 값은 보내지 않는다.
import { ACCOUNT_ENABLED, callApi } from "./accountClient";
import { firstTimeOf, isCountKind, sourceOf, type CountKind, type FirstTime } from "./counts";
import { koreaDay } from "./openDate";

/** 종류마다 마지막으로 센 날. 이 기기에만 둔다. 예: {"visit":"2026-12-28"} */
const LAST_DAYS_KEY = "gaodelink:counted:v1";
const SKIP_KEY = "gaodelink:count-skip";
const TAB_KEY = "gaodelink:counted-tab";

const countedHere = new Set<CountKind>();

/** 운영자가 자기 방문을 빼는 스위치(/stats) */
export function readCountSkip(): boolean {
  try {
    return window.localStorage.getItem(SKIP_KEY) === "1";
  } catch {
    return false;
  }
}

export function writeCountSkip(skip: boolean): void {
  try {
    if (skip) window.localStorage.setItem(SKIP_KEY, "1");
    else window.localStorage.removeItem(SKIP_KEY);
  } catch {
    // 저장이 막힌 브라우저에서는 고를 수 없다.
  }
}

/** 검색 로봇, 자동 시험, 운영자의 브라우저는 세지 않는다. */
export function isCountable(): boolean {
  return (
    ACCOUNT_ENABLED &&
    !navigator.webdriver &&
    !/bot|crawl|spider|lighthouse|headless/i.test(navigator.userAgent) &&
    window.location.pathname !== "/stats" &&
    !readCountSkip()
  );
}

/** 오늘 처음인지 보고, 센 날을 적는다. 적지 못하는 브라우저는 사람 수에 넣지 않는다. 넣으면 열 때마다 새 사람이 된다. */
function markCounted(kind: CountKind, now: number): FirstTime {
  try {
    const days: Record<string, string> = {};
    try {
      const saved = JSON.parse(window.localStorage.getItem(LAST_DAYS_KEY) ?? "{}") as Record<string, unknown> | null;
      for (const [name, day] of Object.entries(saved ?? {})) {
        if (isCountKind(name) && typeof day === "string") days[name] = day;
      }
    } catch {
      // 깨진 값은 버린다.
    }
    const first = firstTimeOf(days[kind] ?? "", now);
    const next = JSON.stringify({ ...days, [kind]: koreaDay(now) });
    window.localStorage.setItem(LAST_DAYS_KEY, next);
    return window.localStorage.getItem(LAST_DAYS_KEY) === next ? first : "no";
  } catch {
    return "no";
  }
}

/** 세지 못해도 화면에는 아무 일도 없다. */
export function count(kind: CountKind): void {
  if (!isCountable()) return;
  const source = sourceOf({
    url: window.location.href,
    referrer: document.referrer,
    userAgent: navigator.userAgent,
  });
  void callApi("POST", "/api/count", { kind, source, first: markCounted(kind, Date.now()) });
}

/** 같은 탭에서는 새로고침하거나 다른 화면으로 옮겨도 한 번만 센다. */
export function countOncePerTab(kind: CountKind): void {
  if (!isCountable() || countedHere.has(kind)) return;
  countedHere.add(kind);
  try {
    const key = `${TAB_KEY}:${kind}`;
    if (window.sessionStorage.getItem(key)) return;
    window.sessionStorage.setItem(key, "1");
  } catch {
    // 저장이 막힌 브라우저에서는 화면을 새로 열 때마다 센다.
  }
  count(kind);
}
