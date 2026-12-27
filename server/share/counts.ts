import {
  isCountKind,
  isCountSource,
  isFirstTime,
  summarizeCounts,
  type CountRow,
} from "../../src/lib/counts";
import { koreaDay } from "../../src/lib/openDate";
import type { AccountConfig } from "../account/config";
import type { Db } from "../account/db";
import { fail, json } from "../account/http";
import type { Session } from "../account/sessions";

/** 한 줄(날짜·종류·온 곳)에 하루 동안 셀 수 있는 만큼. 누군가 마구 보내도 하루 쓰기 한도를 다 쓰지 못한다. */
export const COUNTS_PER_ROW = 5000;
/** STATS_OWNER 가 너무 짧으면 다른 회원도 맞을 수 있다. */
const OWNER_LENGTH = 8;

/** 숫자 하나를 더한다. 주소, 기기, 쿠키, 회원번호는 받지도 적지도 않는다. */
export async function addCount(db: Db, body: Record<string, unknown>, now: number): Promise<Response> {
  const { kind, source, first } = body;
  if (!isCountKind(kind) || !isCountSource(source) || !isFirstTime(first)) return fail("bad_request");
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
    // 온 곳은 방문에서만 나눠 센다.
    .bind(koreaDay(now), kind, kind === "visit" ? source : "other", day, month, ever, COUNTS_PER_ROW)
    .run();
  return json({ ok: true });
}

/** 운영자만 본다. 운영자가 아닌 회원에게는 이런 화면이 없는 것처럼 답한다. */
export async function readStats({ db, env }: AccountConfig, session: Session, now: number): Promise<Response> {
  const owner = env.STATS_OWNER?.trim() ?? "";
  if (owner.length < OWNER_LENGTH || !session.user.id.startsWith(owner)) return fail("not_found", {}, session.cookies);
  const { results } = await db
    .prepare(
      "SELECT day, kind, source, total, day_browsers, month_browsers, all_browsers FROM daily_counts WHERE kind != 'made'"
    )
    .all<CountRow>();
  return json(summarizeCounts(results, now), session.cookies);
}
