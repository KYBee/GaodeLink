// 화면에서 일어난 일을 한곳으로 모은다. 화면은 track()만 부르고, 어디로 보낼지는 여기서 정한다.
// 자체 숫자(countClient)와 구글 애널리틱스(ga, 허용한 브라우저만)로 보낸다. 다른 곳을 더할 때는 SINKS 에 하나를
// 더하면 되고 화면은 고치지 않는다.
// 리스트 이름, 장소 키, 검색어, 주소는 받지 않는다. 받을 수 있는 값은 아래 허용 목록뿐이고 나머지는 버린다.
import { count } from "./countClient";
import { isCountSource, type CountSource } from "./counts";
import { gaEvent } from "./ga";

/**
 * visit: 탭을 처음 엶, share: 리스트를 공유창에 넘기거나 복사함(취소·QR·옮기기는 빼고),
 * open_shared: 받은 리스트 링크를 열어 장소가 보임, shared_list_save: 받은 리스트에서 담음,
 * carry_copy: 사파리·크롬으로 옮기기 링크를 복사함, map_open: 지도 열기 버튼을 누름
 */
export const TRACK_EVENTS = ["visit", "share", "open_shared", "shared_list_save", "carry_copy", "map_open"] as const;
export type TrackEvent = (typeof TRACK_EVENTS)[number];

/** 이벤트마다 받을 수 있는 값. 모두 정해진 이름이나 숫자뿐이다. */
export interface TrackParams {
  visit: { source?: CountSource };
  /** sheet: 공유창에 넘김, copy: 링크를 복사함 */
  share: { method?: "sheet" | "copy" };
  /** 보인 장소 수 */
  open_shared: { places?: number };
  /** 새로 담은 장소 수 */
  shared_list_save: { places?: number };
  carry_copy: Record<string, never>;
  /** app: 지도 앱으로 넘김, web: 웹 지도를 엶, qr: PC에서 폰으로 넘기는 QR 창을 띄움 */
  map_open: { target?: "app" | "web" | "qr" };
}

/** 허용 목록을 거친 값. 보내는 곳(sink)은 이것만 받는다. */
export type SafeParams = { source?: CountSource; method?: "sheet" | "copy"; places?: number; target?: "app" | "web" | "qr" };

/** 보내는 곳 하나. 오류를 내도 다른 곳과 화면에는 영향이 없다. */
export type Sink = (event: TrackEvent, params: SafeParams) => void;

const METHODS = new Set(["sheet", "copy"]);
const TARGETS = new Set(["app", "web", "qr"]);
const MAX_PLACES = 1000;

const ALLOWED: { [E in TrackEvent]: ReadonlyArray<keyof SafeParams> } = {
  visit: ["source"],
  share: ["method"],
  open_shared: ["places"],
  shared_list_save: ["places"],
  carry_copy: [],
  map_open: ["target"],
};

const isTrackEvent = (value: unknown): value is TrackEvent => TRACK_EVENTS.includes(value as TrackEvent);

/** 이 이벤트가 받을 수 있는 이름과 값만 남긴다. 모르는 이름, 범위 밖 값은 조용히 버린다. */
export function safeParams(event: TrackEvent, params: unknown): SafeParams {
  const safe: SafeParams = {};
  if (!params || typeof params !== "object") return safe;
  const given = params as Record<string, unknown>;
  for (const name of ALLOWED[event]) {
    const value = given[name];
    if (name === "source" && isCountSource(value)) safe.source = value;
    if (name === "method" && typeof value === "string" && METHODS.has(value)) safe.method = value as SafeParams["method"];
    if (name === "target" && typeof value === "string" && TARGETS.has(value)) safe.target = value as SafeParams["target"];
    if (name === "places" && Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_PLACES)
      safe.places = value as number;
  }
  return safe;
}

/** 자체 숫자: 방문·공유·받은 링크 열기만 센다. 나머지는 함수 호출을 아끼려고 세지 않는다. */
const countSink: Sink = (event, params) => {
  if (event === "visit") void count("visit", { source: params.source });
  else if (event === "share") void count("share");
  else if (event === "open_shared") void count("open", { source: "link" });
};

/** 구글 애널리틱스: 허용 목록을 거친 값만 넘긴다. 허용하지 않은 브라우저에서는 ga.ts 가 아무것도 하지 않는다. */
const gaSink: Sink = (event, params) => gaEvent(event, params);

const SINKS: readonly Sink[] = [countSink, gaSink];

/** 이 탭에서 이미 알린 것(once 값의 해시). 예: ["open_shared:1a2b3c4d"] */
export const MEASURE_ONCE_KEY = "gaodelink:measure-once:v1";
const ONCE_MAX = 50;
/** sessionStorage 가 막힌 브라우저에서도 같은 화면 안에서는 한 번만 알린다. */
const seenThisPage = new Set<string>();

/** 짧은 해시(FNV-1a). once 값을 그대로 적지 않으려고 쓴다. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    value ^= text.charCodeAt(i);
    value = Math.imul(value, 0x01000193);
  }
  return (value >>> 0).toString(16).padStart(8, "0");
}

function readOnce(): string[] {
  try {
    const saved: unknown = JSON.parse(window.sessionStorage.getItem(MEASURE_ONCE_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

/** 처음이면 적고 true. 이미 알렸으면 false. */
function firstInTab(event: TrackEvent, once: string): boolean {
  const id = `${event}:${hash(once)}`;
  if (seenThisPage.has(id)) return false;
  const seen = readOnce();
  if (seen.includes(id)) return false;
  seenThisPage.add(id);
  try {
    window.sessionStorage.setItem(MEASURE_ONCE_KEY, JSON.stringify([...seen, id].slice(-ONCE_MAX)));
  } catch {
    // 적지 못해도 이 화면 안에서는 한 번만 알린다.
  }
  return true;
}

/**
 * 화면에서 일어난 일을 알린다. 무엇을 하든 오류를 밖으로 내지 않고 화면을 기다리게 하지 않는다.
 * once: 같은 탭에서 같은 값으로는 한 번만 알린다(예: 같은 받은 리스트를 다시 그려도 한 번). 이 값은 해시만 탭에 적고
 * 어디로도 보내지 않는다.
 */
export function track<E extends TrackEvent>(event: E, params?: TrackParams[E], { once }: { once?: string } = {}): void {
  try {
    if (typeof window === "undefined" || !isTrackEvent(event)) return;
    if (once !== undefined && !firstInTab(event, once)) return;
    const safe = safeParams(event, params);
    for (const sink of SINKS) {
      try {
        sink(event, { ...safe });
      } catch {
        // 한 곳이 실패해도 다른 곳은 보낸다.
      }
    }
  } catch {
    // 세지 못해도 화면은 그대로다.
  }
}
