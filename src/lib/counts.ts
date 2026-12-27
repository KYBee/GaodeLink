// 방문과 공유를 세는 규칙. 화면과 서버가 함께 쓴다.
import { koreaDay } from "./openDate";

/** visit: 사이트를 엶, share: 리스트 링크를 보냄, open: 받은 리스트 링크를 엶 */
export const COUNT_KINDS = ["visit", "share", "open"] as const;
export type CountKind = (typeof COUNT_KINDS)[number];

/** 어디서 왔는지. 주소나 검색어는 남기지 않고 이 이름만 센다. */
export const COUNT_SOURCES = ["instagram", "kakao", "search", "link", "other"] as const;
export type CountSource = (typeof COUNT_SOURCES)[number];

export const SOURCE_LABELS: Record<CountSource, string> = {
  instagram: "인스타그램",
  kakao: "카카오톡",
  search: "검색",
  link: "공유받은 링크",
  other: "직접 입력·그 밖",
};

/** 이 브라우저가 얼마 만에 온 것인지. 번호를 붙이지 않고도 몇 개의 브라우저가 왔는지 셀 수 있다. */
export const FIRST_TIMES = ["ever", "month", "day", "no"] as const;
export type FirstTime = (typeof FIRST_TIMES)[number];

export const isCountKind = (value: unknown): value is CountKind => COUNT_KINDS.includes(value as CountKind);
export const isCountSource = (value: unknown): value is CountSource => COUNT_SOURCES.includes(value as CountSource);
export const isFirstTime = (value: unknown): value is FirstTime => FIRST_TIMES.includes(value as FirstTime);

/** lastDay: 이 브라우저를 마지막으로 센 날. 센 적이 없으면 빈칸 */
export function firstTimeOf(lastDay: string, now: number): FirstTime {
  const today = koreaDay(now);
  if (!lastDay) return "ever";
  if (lastDay.slice(0, 7) !== today.slice(0, 7)) return "month";
  return lastDay === today ? "no" : "day";
}

export function sourceOf({ url, referrer, userAgent }: { url: string; referrer: string; userAgent: string }): CountSource {
  const here = new URL(url);
  if (here.pathname === "/list" && here.searchParams.has("p")) return "link";
  let from = "";
  try {
    from = new URL(referrer).hostname;
  } catch {
    // 어디서 왔는지 알려 주지 않는 브라우저가 많다.
  }
  const cameFrom = (...sites: string[]) => sites.some((site) => from === site || from.endsWith(`.${site}`));
  if (here.searchParams.get("utm_source") === "instagram" || /Instagram/.test(userAgent) || cameFrom("instagram.com")) {
    return "instagram";
  }
  if (/KAKAOTALK/.test(userAgent) || cameFrom("kakao.com")) return "kakao";
  if (cameFrom("naver.com", "daum.net", "bing.com") || /^(www\.)?google\.[a-z.]+$/.test(from)) return "search";
  return "other";
}

export interface CountRow {
  day: string;
  kind: CountKind;
  source: CountSource;
  total: number;
  day_browsers: number;
  month_browsers: number;
  all_browsers: number;
}

export interface Tally {
  count: number;
  browsers: number;
}

export interface CountSummary {
  today: string;
  totals: Record<CountKind, { today: Tally; month: Tally; all: Tally }>;
  /** 이번 달 방문을 온 곳별로 */
  sources: ({ source: CountSource } & Tally)[];
  /** 최근 14일. 아무도 오지 않은 날도 0으로 넣는다. 새 날짜가 앞에 온다. */
  days: ({ day: string } & Record<CountKind, Tally>)[];
}

const DAYS_SHOWN = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export function summarizeCounts(rows: CountRow[], now: number): CountSummary {
  const today = koreaDay(now);
  const month = today.slice(0, 7);
  const tally = (
    picked: CountRow[],
    browsers: "day_browsers" | "month_browsers" | "all_browsers"
  ): Tally => ({
    count: picked.reduce((sum, row) => sum + row.total, 0),
    browsers: picked.reduce((sum, row) => sum + row[browsers], 0),
  });
  const forEachKind = <T>(make: (kind: CountKind) => T) =>
    Object.fromEntries(COUNT_KINDS.map((kind) => [kind, make(kind)])) as Record<CountKind, T>;
  const thisMonth = rows.filter((row) => row.day.startsWith(month));

  return {
    today,
    totals: forEachKind((kind) => {
      const mine = rows.filter((row) => row.kind === kind);
      return {
        today: tally(mine.filter((row) => row.day === today), "day_browsers"),
        month: tally(mine.filter((row) => row.day.startsWith(month)), "month_browsers"),
        all: tally(mine, "all_browsers"),
      };
    }),
    sources: COUNT_SOURCES.map((source) => ({
      source,
      ...tally(thisMonth.filter((row) => row.kind === "visit" && row.source === source), "month_browsers"),
    })),
    days: Array.from({ length: DAYS_SHOWN }, (_, i) => {
      const day = koreaDay(now - i * DAY_MS);
      const ofDay = rows.filter((row) => row.day === day);
      return { day, ...forEachKind((kind) => tally(ofDay.filter((row) => row.kind === kind), "day_browsers")) };
    }),
  };
}
