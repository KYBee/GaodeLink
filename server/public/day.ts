// 날짜 도우미. 화면 쪽 src/lib/openDate.ts 와 같은 규칙(한국 0시부터 켜짐)을 서버에서 다시 확인한다.

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 한국 날짜. 예: "2027-01-05" */
export function koreaDay(now: number): string {
  return new Date(now + KOREA_OFFSET_MS).toISOString().slice(0, 10);
}

/** UTC 날짜. D1 무료 한도가 다시 채워지는 기준이다. */
export function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** 달력에 있는 날짜(YYYY-MM-DD)일 때만 그대로, 아니면 null. */
export function parseDay(value: string | null | undefined): string | null {
  const day = value?.trim() ?? "";
  if (!DAY.test(day)) return null;
  const time = Date.parse(`${day}T00:00:00Z`);
  return !Number.isNaN(time) && utcDay(time) === day ? day : null;
}

export function addDays(day: string, days: number): string {
  return utcDay(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS);
}

/** from 부터 to 까지 며칠인지(둘 다 넣어서). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS) + 1;
}

/** 값이 비었거나 날짜가 아니면 꺼짐. 그날 한국 0시부터 켜짐. */
export function isOpenFrom(date: string | undefined, now: number): boolean {
  const day = parseDay(date);
  return day !== null && koreaDay(now) >= day;
}
