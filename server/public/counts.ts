// POST /api/public/count: 숫자 하나를 더한다. 주소, 기기, 쿠키, IP, 회원번호는 받지도 적지도 않는다.
import type { Db } from "../account/db";
import { addDays, isOpenFrom, koreaDay, utcDay } from "./day";
import { fail, isMissingTable, logCode, noContent, readJsonBody, type PublicContext } from "./http";
import { COUNT_BODY_MAX_BYTES, COUNT_WRITES_PER_DAY, COUNTS_PER_ROW } from "./limits";

export const COUNT_KINDS = ["visit", "share", "open"] as const;
export const COUNT_SOURCES = ["instagram", "kakao", "search", "link", "other"] as const;
/** 브라우저가 이 종류를 언제 마지막으로 셌는지. ever = 처음, month = 이번 달 처음, day = 오늘 처음, no = 오늘 또. */
export const FIRST_TIMES = ["ever", "month", "day", "no"] as const;

export type CountKind = (typeof COUNT_KINDS)[number];
export type CountSource = (typeof COUNT_SOURCES)[number];
export type FirstTime = (typeof FIRST_TIMES)[number];

function oneOf<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (values as readonly string[]).includes(value);
}

/**
 * 이 UTC 날에 숫자 쪽이 쓴 줄 수(어림). 표는 한국 날짜로 쌓이는데 한도는 UTC 0시에 다시 채워지므로,
 * UTC 날 U 에 걸치는 한국 날짜 U 와 U+1 의 합을 센다. 한국 날짜 U 의 0~9시(앞 UTC 날)까지 더해지니 실제보다 크게 잡힌다.
 */
export async function countWritesToday(db: Db, now: number): Promise<number> {
  const today = utcDay(now);
  const row = await db
    .prepare("SELECT COALESCE(SUM(total), 0) AS n FROM daily_counts WHERE day IN (?, ?)")
    .bind(today, addDays(today, 1))
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

/** 한 줄을 더한다. 그 줄이 이미 하루 몫을 다 썼으면 아무것도 쓰지 않는다. */
export async function addCount(db: Db, kind: CountKind, source: CountSource, first: FirstTime, now: number) {
  const ever = first === "ever" ? 1 : 0;
  const month = ever || first === "month" ? 1 : 0;
  const day = month || first === "day" ? 1 : 0;
  await db
    .prepare(
      `INSERT INTO daily_counts (day, kind, source, total, day_browsers, month_browsers, all_browsers)
       VALUES (?, ?, ?, 1, ?, ?, ?)
       ON CONFLICT (day, kind, source) DO UPDATE SET
         total = total + 1,
         day_browsers = day_browsers + excluded.day_browsers,
         month_browsers = month_browsers + excluded.month_browsers,
         all_browsers = all_browsers + excluded.all_browsers
       WHERE total < ?`
    )
    .bind(koreaDay(now), kind, source, day, month, ever, COUNTS_PER_ROW)
    .run();
}

export async function handleCount(request: Request, { config, deps }: PublicContext): Promise<Response> {
  const body = await readJsonBody(request, config.appOrigin, COUNT_BODY_MAX_BYTES);
  if (body instanceof Response) return body;
  const { kind, source, first } = body;
  if (!oneOf(COUNT_KINDS, kind) || !oneOf(COUNT_SOURCES, source) || !oneOf(FIRST_TIMES, first)) {
    return fail("bad_request");
  }
  const now = deps.now();
  // 화면도 같은 날짜를 보지만, 시계가 틀린 기기나 직접 부른 요청은 여기서 거른다.
  if (!isOpenFrom(config.env.NEXT_PUBLIC_COUNT_FROM, now)) return noContent();
  try {
    if ((await countWritesToday(config.db, now)) >= COUNT_WRITES_PER_DAY) return noContent();
    await addCount(config.db, kind, source, first, now);
  } catch (error) {
    // 표가 없거나 D1 한도를 넘은 날에도 화면은 아무 일 없이 지나가게 한다. 숫자만 안 쌓인다.
    logCode("count_failed", isMissingTable(error) ? "db_no_table" : "unexpected");
  }
  return noContent();
}
