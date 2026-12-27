// 구글 애널리틱스를 써도 되는지 이 브라우저가 고른 값. 고르기 전에는 아무것도 불러오지 않는다.
// 값은 이 브라우저에만 적고 어디로도 보내지 않는다. 다른 탭에서 바꾸면 storage 알림으로 따라 바뀐다.
import { koreaDay } from "./openDate";

/** 예: {"choice":"granted","date":"2026-12-28"} */
export const ANALYTICS_CONSENT_KEY = "gaodelink:analytics-consent:v1";

export type AnalyticsChoice = "granted" | "denied";
/** unknown: 아직 고르지 않음(또는 저장소가 막혀 읽지 못함) */
export type AnalyticsConsent = AnalyticsChoice | "unknown";

interface Saved {
  choice: AnalyticsChoice;
  /** 고른 한국 날짜 */
  date: string;
}

type Storage = Pick<globalThis.Storage, "getItem" | "setItem">;

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** 저장된 값을 읽는다. 모양이 다르면 고르지 않은 것으로 본다. */
export function parseConsent(raw: string | null): AnalyticsConsent {
  if (!raw) return "unknown";
  try {
    const saved = JSON.parse(raw) as Partial<Saved> | null;
    return saved?.choice === "granted" || saved?.choice === "denied" ? saved.choice : "unknown";
  } catch {
    return "unknown";
  }
}

/** 저장소가 막혀 적지 못했을 때도 이 화면 안에서는 고른 값을 따른다. */
let memory: AnalyticsConsent = "unknown";
const listeners = new Set<() => void>();

export function readConsent(): AnalyticsConsent {
  const store = storage();
  if (!store) return memory;
  try {
    const saved = parseConsent(store.getItem(ANALYTICS_CONSENT_KEY));
    return saved === "unknown" ? memory : saved;
  } catch {
    return memory;
  }
}

/** 고른 값을 적고 듣는 곳에 알린다. 적지 못해도 이 화면 안에서는 그 값을 쓴다. */
export function writeConsent(choice: AnalyticsChoice, now: number = Date.now()): void {
  memory = choice;
  try {
    storage()?.setItem(ANALYTICS_CONSENT_KEY, JSON.stringify({ choice, date: koreaDay(now) } satisfies Saved));
  } catch {
    // 저장이 막혀도 이 화면 안에서는 따른다.
  }
  for (const listener of [...listeners]) listener();
}

/** useSyncExternalStore 에 넘기는 구독 함수 */
export function subscribeConsent(onChange: () => void): () => void {
  listeners.add(onChange);
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === ANALYTICS_CONSENT_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
}
