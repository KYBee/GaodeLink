// GET /api/stats: 운영자에게만 하루 합계를 준다. 새 주소 가운데 유일하게 계정 세션 쿠키를 읽는다.
import { readConfig, type AccountEnv, type Deps } from "../account/config";
import { fail, json } from "../account/http";
import { readSession, staleSessionCookies } from "../account/sessions";
import { addDays, daysBetween, parseDay } from "./day";
import { isMissingTable, logCode } from "./http";
import { COUNT_WRITES_PER_DAY, COUNTS_PER_ROW, STATS_MAX_DAYS } from "./limits";

export interface CountRow {
  day: string;
  kind: string;
  source: string;
  total: number;
  day_browsers: number;
  month_browsers: number;
  all_browsers: number;
}

/**
 * 한도 때문에 숫자가 덜 쌓였을 수 있는 한국 날짜.
 * - 한 줄이 하루 몫(COUNTS_PER_ROW)에 닿은 날
 * - UTC 날 U 에 걸친 한국 날짜 U, U+1 의 합이 하루 몫(COUNT_WRITES_PER_DAY)에 닿았으면 두 날 모두.
 *   서버가 멈출 때 보는 합과 같은 묶음이라 멈춘 날은 빠지지 않는다. 대신 멈추지 않은 날이 들어갈 수는 있다.
 */
export function stoppedDays(rows: CountRow[], from: string, to: string): string[] {
  const sums = new Map<string, number>();
  const stopped = new Set<string>();
  for (const row of rows) {
    sums.set(row.day, (sums.get(row.day) ?? 0) + row.total);
    if (row.total >= COUNTS_PER_ROW) stopped.add(row.day);
  }
  for (let day = addDays(from, -1); day <= to; day = addDays(day, 1)) {
    const next = addDays(day, 1);
    if ((sums.get(day) ?? 0) + (sums.get(next) ?? 0) >= COUNT_WRITES_PER_DAY) {
      stopped.add(day);
      stopped.add(next);
    }
  }
  return [...stopped].filter((day) => day >= from && day <= to).sort();
}

export async function handleStats(request: Request, env: AccountEnv, deps: Deps): Promise<Response> {
  const config = readConfig(env);
  if (!config) return fail("not_found");
  const url = new URL(request.url);
  if (url.origin !== config.appOrigin || request.method !== "GET") return fail("not_found");
  try {
    const session = await readSession(config, request, deps.now());
    if (!session) return fail("signed_out", {}, staleSessionCookies(request));
    // 앞 몇 글자만 맞춰 보지 않는다. 내부 계정 ID 전체가 같아야 한다.
    const owner = config.env.STATS_OWNER_ID?.trim() ?? "";
    if (!owner || session.user.id !== owner) return json({ error: "not_owner" }, session.cookies, 403);

    const from = parseDay(url.searchParams.get("from"));
    const to = parseDay(url.searchParams.get("to"));
    if (!from || !to || from > to || daysBetween(from, to) > STATS_MAX_DAYS) {
      return fail("bad_request", {}, session.cookies);
    }
    // 멈춘 날을 가리려면 앞뒤 하루씩 더 읽어야 한다.
    const { results } = await config.db
      .prepare(
        `SELECT day, kind, source, total, day_browsers, month_browsers, all_browsers
         FROM daily_counts WHERE day BETWEEN ? AND ? ORDER BY day, kind, source`
      )
      .bind(addDays(from, -1), addDays(to, 1))
      .all<CountRow>();
    const days = results.filter((row) => row.day >= from && row.day <= to);
    return json({ days, stoppedDays: stoppedDays(results, from, to) }, session.cookies);
  } catch (error) {
    const missing = isMissingTable(error);
    logCode("failed", "stats", missing ? "db_no_table" : "unexpected");
    return missing ? json({ error: "not_ready" }, [], 503) : fail("server_error");
  }
}
