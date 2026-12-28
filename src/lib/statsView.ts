// 운영자 숫자 화면(/stats)이 서버 답을 표로 바꾸는 규칙. 저장소나 네트워크는 건드리지 않는다.
// 브라우저 수는 사람 수가 아니다. 오늘·이번 달·전체만 맞고, 임의 기간은 건수만 맞다(docs/12_SHARE_AND_COUNTS.md 3장).
import { COUNT_KINDS, COUNT_SOURCES, isCountKind, isCountSource, type CountKind, type CountSource } from "./counts";
import { parseOpenDate } from "./openDate";

/** 서버가 한 번에 주는 최대 기간(server/public/limits.ts 의 STATS_MAX_DAYS 와 같다) */
export const STATS_WINDOW_DAYS = 92;
/** 전체를 모으려고 서버를 부르는 횟수의 상한. 92일 × 12 ≈ 3년 */
export const STATS_MAX_WINDOWS = 12;
export const RECENT_DAYS = 14;

export const SOURCE_LABELS: Record<CountSource, string> = {
  instagram: "인스타그램",
  kakao: "카카오톡",
  search: "검색",
  link: "받은 링크",
  other: "그 밖",
};

export interface StatsRow {
  day: string;
  kind: CountKind;
  source: CountSource | null;
  total: number;
  day_browsers: number;
  month_browsers: number;
  all_browsers: number;
}

export interface StatsAnswer {
  days: StatsRow[];
  stoppedDays: string[];
}

export interface Tally {
  count: number;
  browsers: number;
}

export interface KindTotals {
  today: Tally;
  month: Tally;
  all: Tally;
}

export type KindCounts = Record<CountKind, number>;

export interface StatsView {
  today: string;
  /** 전체를 센 첫날 */
  start: string;
  totals: Record<CountKind, KindTotals>;
  /** 이번 달 온 곳별 건수. 방문이 많은 순 */
  sources: ({ source: CountSource } & KindCounts)[];
  /** 최근 14일 건수. 오늘이 맨 위 */
  days: ({ day: string } & KindCounts)[];
  stoppedDays: string[];
}

/** 서버가 못 준 까닭. signed_out: 로그인 안 함, not_owner: 다른 계정, failed: 그 밖 */
export type StatsProblem = "signed_out" | "not_owner" | "failed";

export function problemOf(status: number): StatsProblem {
  if (status === 401) return "signed_out";
  if (status === 403) return "not_owner";
  return "failed";
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/**
 * 서버에서 읽기 시작할 날. 숫자 세기를 켠 날(NEXT_PUBLIC_COUNT_FROM)부터 읽되,
 * 이번 달과 최근 14일은 늘 들어가게 한다. 3년보다 앞은 읽지 않는다.
 */
export function statsStart(countFrom: string | undefined, today: string): string {
  const monthStart = `${today.slice(0, 7)}-01`;
  const recentStart = addDays(today, -(RECENT_DAYS - 1));
  let start = monthStart < recentStart ? monthStart : recentStart;
  const from = parseOpenDate(countFrom);
  if (from && from < start) start = from;
  const earliest = addDays(today, -(STATS_WINDOW_DAYS * STATS_MAX_WINDOWS - 1));
  return start < earliest ? earliest : start;
}

/** start 부터 today 까지를 92일씩 자른다. 최근 기간이 먼저. */
export function statsWindows(start: string, today: string): { from: string; to: string }[] {
  const windows: { from: string; to: string }[] = [];
  let to = today;
  while (to >= start && windows.length < STATS_MAX_WINDOWS) {
    const earliest = addDays(to, -(STATS_WINDOW_DAYS - 1));
    const from = earliest < start ? start : earliest;
    windows.push({ from, to });
    to = addDays(from, -1);
  }
  return windows;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const count = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;

/** 서버 답을 읽는다. 모양이 다르면 null, 모르는 종류의 줄은 버린다. */
export function parseStatsAnswer(value: unknown): StatsAnswer | null {
  if (!value || typeof value !== "object") return null;
  const { days, stoppedDays } = value as Record<string, unknown>;
  if (!Array.isArray(days)) return null;
  const rows: StatsRow[] = [];
  for (const item of days) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (typeof row.day !== "string" || !DAY.test(row.day) || !isCountKind(row.kind)) continue;
    rows.push({
      day: row.day,
      kind: row.kind,
      source: isCountSource(row.source) ? row.source : null,
      total: count(row.total),
      day_browsers: count(row.day_browsers),
      month_browsers: count(row.month_browsers),
      all_browsers: count(row.all_browsers),
    });
  }
  const stopped = Array.isArray(stoppedDays)
    ? stoppedDays.filter((day): day is string => typeof day === "string" && DAY.test(day))
    : [];
  return { days: rows, stoppedDays: stopped };
}

const zeroCounts = (): KindCounts => ({ visit: 0, share: 0, open: 0 });
const zeroTally = (): Tally => ({ count: 0, browsers: 0 });

/** 여러 기간의 답을 합쳐 화면에 보일 숫자로 만든다. today 는 한국 날짜. */
export function summarizeStats(answers: StatsAnswer[], today: string, start: string): StatsView {
  const month = today.slice(0, 7);
  const recentStart = addDays(today, -(RECENT_DAYS - 1));
  const totals = Object.fromEntries(
    COUNT_KINDS.map((kind) => [kind, { today: zeroTally(), month: zeroTally(), all: zeroTally() }])
  ) as Record<CountKind, KindTotals>;
  const sources = new Map<CountSource, KindCounts>(COUNT_SOURCES.map((source) => [source, zeroCounts()]));
  const days = new Map<string, KindCounts>();
  for (let day = today; day >= recentStart; day = addDays(day, -1)) days.set(day, zeroCounts());

  // 기간이 겹쳐 같은 줄이 두 번 와도 한 번만 더한다.
  const seen = new Set<string>();
  const stopped = new Set<string>();
  for (const answer of answers) {
    for (const day of answer.stoppedDays) if (day >= start && day <= today) stopped.add(day);
    for (const row of answer.days) {
      if (row.day < start || row.day > today) continue;
      const key = `${row.day}|${row.kind}|${row.source ?? ""}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const tally = totals[row.kind];
      tally.all.count += row.total;
      tally.all.browsers += row.all_browsers;
      if (row.day.slice(0, 7) === month) {
        tally.month.count += row.total;
        tally.month.browsers += row.month_browsers;
        if (row.source) sources.get(row.source)![row.kind] += row.total;
      }
      if (row.day === today) {
        tally.today.count += row.total;
        tally.today.browsers += row.day_browsers;
      }
      const recent = days.get(row.day);
      if (recent) recent[row.kind] += row.total;
    }
  }

  return {
    today,
    start,
    totals,
    sources: COUNT_SOURCES.map((source) => ({ source, ...sources.get(source)! })).sort(
      (a, b) => b.visit - a.visit || b.share + b.open - (a.share + a.open)
    ),
    days: [...days].map(([day, counts]) => ({ day, ...counts })),
    stoppedDays: [...stopped].sort(),
  };
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

/** "2027-01-05" → "1.5 화" */
export function shortDay(day: string): string {
  const [, month, date] = day.split("-").map(Number);
  return `${month}.${date} ${WEEKDAYS[new Date(`${day}T00:00:00Z`).getUTCDay()]}`;
}

/** "2027-01-05" → "1월 5일". 올해가 아니면 연도도 붙인다. */
export function longDay(day: string, today: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const text = `${month}월 ${date}일`;
  return day.slice(0, 4) === today.slice(0, 4) ? text : `${year}년 ${text}`;
}
