// 날짜를 정해 두고 그날부터 켜는 기능. 처리방침에 "바뀌면 7일 전에 알린다"고 적어서, 알린 뒤 저절로 켜지게 한다.
// 날짜는 한국 날짜(YYYY-MM-DD)로 적고, 그날 한국 0시(UTC+9, 서머타임 없음)부터 켜진다.

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 한국 날짜. 예: "2027-01-05" */
export function koreaDay(now: number = Date.now()): string {
  return new Date(now + KOREA_OFFSET_MS).toISOString().slice(0, 10);
}

/** 달력에 있는 날짜 모양이면 다듬은 값, 아니면 null(그 기능은 꺼져 있다). "2027-02-30" 같은 날도 null. */
export function parseOpenDate(value: string | null | undefined): string | null {
  const day = typeof value === "string" ? value.trim() : "";
  const match = DAY.exec(day);
  if (!match) return null;
  const [year, month, date] = match.slice(1).map(Number);
  const check = new Date(Date.UTC(year, month - 1, date));
  const real =
    check.getUTCFullYear() === year && check.getUTCMonth() === month - 1 && check.getUTCDate() === date;
  return real ? day : null;
}

/** 정한 날 한국 0시부터 true. 값이 없거나 날짜가 아니면 false. */
export function isOpenFrom(date: string | undefined, now: number = Date.now()): boolean {
  const day = parseOpenDate(date);
  return day !== null && Number.isFinite(now) && koreaDay(now) >= day;
}
