// 날짜를 정해 두고 그날부터 켜는 기능. 처리방침에 "바뀌면 7일 전에 알린다"고 적어서, 알린 뒤 저절로 켜지게 한다.

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 한국 날짜. 예: "2027-01-05" */
export function koreaDay(now: number): string {
  return new Date(now + KOREA_OFFSET_MS).toISOString().slice(0, 10);
}

/** 설정값이 날짜 모양이 아니면 null. 이때 그 기능은 꺼져 있다. */
export function parseOpenDate(value: string | undefined): string | null {
  const day = value?.trim() ?? "";
  return DAY.test(day) && !Number.isNaN(Date.parse(day)) ? day : null;
}

/** 한국 시각으로 그날 0시부터 켜진다. */
export function hasOpened(openDate: string | null, now: number): boolean {
  return openDate !== null && koreaDay(now) >= openDate;
}

export function formatKoreanDate(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${year}년 ${month}월 ${date}일`;
}
