// 방문·공유·받은 링크 열기를 세는 규칙. 화면과 서버가 함께 쓴다. 저장소나 네트워크는 건드리지 않는다.
// 번호·쿠키·IP 없이, 이 브라우저가 종류마다 마지막으로 센 한국 날짜만 기억해서 '처음'인지를 가린다.
import { parseOpenDate } from "./openDate";

/** visit: 사이트를 엶(탭 하나에 한 번), share: 리스트를 공유창에 넘기거나 복사함, open: 받은 리스트 링크를 엶 */
export const COUNT_KINDS = ["visit", "share", "open"] as const;
export type CountKind = (typeof COUNT_KINDS)[number];

/** 어디서 왔는지. 주소나 검색어는 남기지 않고 이 이름만 센다. link 는 받은 리스트 링크로 연 것. */
export const COUNT_SOURCES = ["instagram", "kakao", "search", "link", "other"] as const;
export type CountSource = (typeof COUNT_SOURCES)[number];

/** 이 브라우저가 이 종류로 처음인지: 처음 / 이번 달 처음 / 오늘 처음 / 오늘 또 */
export const FIRST_TIMES = ["ever", "month", "day", "no"] as const;
export type FirstTime = (typeof FIRST_TIMES)[number];

export const isCountKind = (value: unknown): value is CountKind => COUNT_KINDS.includes(value as CountKind);
export const isCountSource = (value: unknown): value is CountSource => COUNT_SOURCES.includes(value as CountSource);
export const isFirstTime = (value: unknown): value is FirstTime => FIRST_TIMES.includes(value as FirstTime);

/** 종류마다 마지막으로 센 한국 날짜. 예: {"visit":"2027-01-05"} */
export type CountState = Partial<Record<CountKind, string>>;

/** 저장된 값을 읽는다. 깨졌거나 모르는 값은 버린다. */
export function parseCountState(raw: string | null | undefined): CountState {
  if (!raw) return {};
  let saved: unknown;
  try {
    saved = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
  const state: CountState = {};
  for (const kind of COUNT_KINDS) {
    const day = parseOpenDate((saved as Record<string, unknown>)[kind] as string | undefined);
    if (day) state[kind] = day;
  }
  return state;
}

/** lastDay: 마지막으로 센 한국 날짜(없으면 빈칸), today: 오늘 한국 날짜 */
export function firstTimeOf(lastDay: string | undefined, today: string): FirstTime {
  if (!lastDay) return "ever";
  if (lastDay === today) return "no";
  return lastDay.slice(0, 7) === today.slice(0, 7) ? "day" : "month";
}

/** 이번에 셀 때 보낼 '처음' 값과 새로 적을 상태 */
export function nextCountState(
  state: CountState,
  kind: CountKind,
  today: string
): { first: FirstTime; state: CountState } {
  return { first: firstTimeOf(state[kind], today), state: { ...state, [kind]: today } };
}

const SEARCH_SITES = ["naver.com", "daum.net", "bing.com", "duckduckgo.com", "yahoo.com", "yahoo.co.jp", "baidu.com", "ecosia.org"];

/**
 * 어디서 왔는지 이름만 고른다.
 * - link: 받은 리스트 링크(/list?p=…)로 열었다. 브라우저 옮기기(carry=1)는 받은 링크가 아니다.
 * - instagram / kakao: utm_source, 앞 화면 주소, 앱 안 브라우저 표시로 본다.
 * - search: 검색 사이트에서 왔다. 검색어는 보지 않는다.
 */
export function sourceOf({
  url,
  referrer,
  userAgent = "",
}: {
  url: string;
  referrer: string;
  userAgent?: string;
}): CountSource {
  let here: URL | null = null;
  try {
    here = new URL(url);
  } catch {
    // 주소를 읽지 못하면 앞 화면만 본다.
  }
  if (here?.pathname === "/list" && here.searchParams.get("p") && here.searchParams.get("carry") !== "1") {
    return "link";
  }

  let from = "";
  try {
    from = new URL(referrer).hostname.toLowerCase();
  } catch {
    // 어디서 왔는지 알려 주지 않는 브라우저가 많다.
  }
  const cameFrom = (...sites: string[]) => sites.some((site) => from === site || from.endsWith(`.${site}`));
  const utm = here?.searchParams.get("utm_source")?.toLowerCase() ?? "";

  if (utm === "instagram" || cameFrom("instagram.com") || /\bInstagram\b/.test(userAgent)) return "instagram";
  if (utm === "kakao" || utm === "kakaotalk" || cameFrom("kakao.com") || /KAKAOTALK/i.test(userAgent)) return "kakao";
  if (cameFrom(...SEARCH_SITES) || /(^|\.)google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(from)) return "search";
  return "other";
}
