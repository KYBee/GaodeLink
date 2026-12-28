// 짧은 공유 링크. POST /api/public/share 로 만들고, GET /s/{id}(functions/s/[id].ts)로 연다.
// 누가 만들었는지(쿠키, 회원번호, IP)는 받지도 적지도 않는다. 열 때도 쿠키를 읽지 않는다.
//
// 만들기 응답(화면 PR이 이 값에 맞춘다)
// - 200 { id }: 새로 만들었거나, 같은 이름·장소로 이미 만든 링크
// - 404: 켜는 날(NEXT_PUBLIC_SHORT_LINKS_FROM) 전이거나 값이 없다. 주소가 없는 것처럼 보이게 한다
// - 429: 오늘(UTC) 새 링크 500개를 다 썼거나 표가 5만 줄에 찼다
// - 503: 표가 없거나 D1 이 실패했다
// - 400·403·413: 틀린 본문, 다른 사이트, 20KB 넘는 본문
// 화면은 200 이 아니면 모두 긴 링크(/list?p=…&n=…)로 공유한다.
import { readConfig, type AccountEnv, type Deps } from "../account/config";
import type { Db } from "../account/db";
import { DAY_MS } from "../account/sessions";
import {
  buildShareUrl,
  isPlaceKey,
  MY_LIST_MAX,
  normalizeKeys,
  normalizeListName,
  parseStoredList,
} from "../../src/lib/mylist";
import { isOpenFrom, utcDay } from "./day";
import { fail, isMissingTable, json, logCode, readJsonBody, type PublicContext } from "./http";
import { PLACE_KEYS } from "./placeKeys.generated";

/** 이름 30자와 장소 100곳이면 5KB 안팎이다. */
export const SHARE_BODY_MAX_BYTES = 20 * 1024;
/** 하루(UTC)에 새로 만드는 링크 수. D1 쓰기 한도를 로그인·저장 몫으로 남긴다. */
export const SHARES_PER_DAY = 500;
/** 표 전체 줄 수. 정리가 만들기를 못 따라가도 이 이상 쌓이지 않는다. */
export const SHARES_MAX_ROWS = 50_000;
/**
 * 전체 줄 수(COUNT)는 표를 다 읽어 비싸므로, 오늘 만든 수가 이 값의 배수일 때만 센다.
 * 그사이 많아야 이만큼 더 생기므로 '전체 + 이 값'이 상한을 넘으면 멈춘다. 그래서 표는 5만 줄을 넘지 않는다.
 */
export const SHARES_COUNT_EVERY = 25;
/** 오늘 만든 수가 이 값의 배수일 때(하루 첫 링크 포함) 오래된 링크를 조금 지운다. Pages 에는 예약 실행이 없다. */
export const SHARES_CLEAN_EVERY = 100;
export const SHARES_CLEAN_LIMIT = 50;
/** 이만큼 아무도 열지 않은 링크는 지운다. 여행 준비가 몇 달 걸려서 1년. */
export const SHARE_KEEP_MS = 365 * DAY_MS;
/** 열 때마다 쓰지 않게 last_opened_at 은 이만큼 지났을 때만 고친다. */
export const SHARE_TOUCH_AFTER_MS = 30 * DAY_MS;
/** 같은 ID에 다른 리스트가 있으면 소금을 바꿔 다시 만든다. 이만큼 해도 안 되면 503. */
export const SHARE_ID_TRIES = 4;

export const SHARE_ID_LENGTH = 10;
/** 헷갈리는 글자(i, l, o, u)를 뺀 32자. 32는 256을 나누어 떨어뜨려 글자마다 나올 확률이 같다. */
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";
export const SHARE_ID_PATTERN = /^[0-9a-hjkmnp-tv-z]{10}$/;

const PLACE_KEY_SET: ReadonlySet<string> = new Set(PLACE_KEYS);
/** 표가 찼다고 본 시각까지. 찬 표에서 만들 때마다 전체를 다시 세지 않게 잠깐 기억한다(같은 함수 인스턴스 안에서만). */
const fullUntil = new WeakMap<Db, number>();
const FULL_RECHECK_MS = 10 * 60 * 1000;

interface ShareRow {
  name: string;
  place_keys: string;
  last_opened_at: number;
}

/** 같은 이름·장소는 늘 같은 ID가 된다. salt 는 다른 리스트와 ID가 겹쳤을 때만 바꾼다. */
export async function shareIdOf(name: string, keys: string[], salt = 0): Promise<string> {
  const text = `share.v1.${JSON.stringify([name, keys])}${salt ? `.${salt}` : ""}`;
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
  return Array.from(bytes.slice(0, SHARE_ID_LENGTH), (byte) => ALPHABET[byte % ALPHABET.length]).join("");
}

/**
 * 받은 본문을 저장할 모양으로 다듬는다. 틀리면 null.
 * 이름은 내 리스트 이름과 같은 규칙(30자, 한 줄). 장소는 옛 키를 남긴 키로 바꾸고, 중복과 공개 장소에 없는 키를 버린다.
 */
export function readShareList(body: Record<string, unknown>): { name: string; keys: string[] } | null {
  const { name, keys } = body;
  if (typeof name !== "string" || !Array.isArray(keys)) return null;
  if (keys.length === 0 || keys.length > MY_LIST_MAX || !keys.every(isPlaceKey)) return null;
  const known = normalizeKeys(keys).filter((key) => PLACE_KEY_SET.has(key));
  return known.length > 0 ? { name: normalizeListName(name), keys: known } : null;
}

async function readRow(db: Db, id: string): Promise<ShareRow | null> {
  return db
    .prepare("SELECT name, place_keys, last_opened_at FROM shares WHERE id = ?")
    .bind(id)
    .first<ShareRow>();
}

/**
 * 오늘(UTC) 만든 링크 수. 새 줄은 last_opened_at 도 만든 시각이라 그 색인으로 오늘 손댄 줄만 읽는다.
 * 새로 만들 수 없으면 null.
 */
async function roomToCreate(db: Db, now: number): Promise<number | null> {
  const dayStart = Date.parse(`${utcDay(now)}T00:00:00Z`);
  const row = await db
    .prepare("SELECT COUNT(*) AS n FROM shares WHERE last_opened_at >= ? AND created_at >= ?")
    .bind(dayStart, dayStart)
    .first<{ n: number }>();
  const today = Number(row?.n ?? 0);
  if (today >= SHARES_PER_DAY) return null;
  if (today % SHARES_COUNT_EVERY === 0) {
    if ((fullUntil.get(db) ?? 0) > now) return null;
    const total = await db.prepare("SELECT COUNT(*) AS n FROM shares").first<{ n: number }>();
    if (Number(total?.n ?? 0) + SHARES_COUNT_EVERY > SHARES_MAX_ROWS) {
      fullUntil.set(db, now + FULL_RECHECK_MS);
      return null;
    }
  }
  return today;
}

async function cleanUp(db: Db, now: number): Promise<void> {
  try {
    await db
      .prepare(
        `DELETE FROM shares WHERE id IN (
           SELECT id FROM shares WHERE last_opened_at < ? ORDER BY last_opened_at LIMIT ?)`
      )
      .bind(now - SHARE_KEEP_MS, SHARES_CLEAN_LIMIT)
      .run();
  } catch {
    logCode("share_clean_failed");
  }
}

async function createShare(db: Db, deps: Deps, list: { name: string; keys: string[] }): Promise<Response> {
  const now = deps.now();
  const placeKeys = JSON.stringify(list.keys);
  for (let salt = 0; salt < SHARE_ID_TRIES; salt += 1) {
    const id = await shareIdOf(list.name, list.keys, salt);
    let row = await readRow(db, id);
    if (!row) {
      // 이미 있는 리스트는 한도와 상관없이 돌려주고, 새 줄을 만들 때만 한도를 본다.
      const today = await roomToCreate(db, now);
      if (today === null) return fail("too_many");
      const { meta } = await db
        .prepare(
          `INSERT INTO shares (id, name, place_keys, created_at, last_opened_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (id) DO NOTHING`
        )
        .bind(id, list.name, placeKeys, now, now)
        .run();
      if (meta.changes > 0) {
        if (today % SHARES_CLEAN_EVERY === 0) deps.waitUntil(cleanUp(db, now));
        return json({ id });
      }
      // 그사이 누가 같은 ID를 넣었다. 같은 리스트인지 다시 본다.
      row = await readRow(db, id);
    }
    if (row && row.name === list.name && row.place_keys === placeKeys) return json({ id });
  }
  logCode("share_failed", "id_taken");
  return fail("not_ready");
}

export async function handleShare(request: Request, { config, deps }: PublicContext): Promise<Response> {
  // 켜는 날 전에는 주소가 없는 것처럼 404. 화면도 날짜를 보지만 시계가 틀린 기기와 직접 부른 요청은 여기서 거른다.
  if (!isOpenFrom(config.env.NEXT_PUBLIC_SHORT_LINKS_FROM, deps.now())) return fail("not_found");
  const body = await readJsonBody(request, config.appOrigin, SHARE_BODY_MAX_BYTES);
  if (body instanceof Response) return body;
  const list = readShareList(body);
  if (!list) return fail("bad_request");
  try {
    return await createShare(config.db, deps, list);
  } catch (error) {
    // 표가 없거나 D1 이 멈춘 날에도 화면은 긴 링크로 공유한다.
    logCode("share_failed", isMissingTable(error) ? "db_no_table" : "unexpected");
    return fail("not_ready");
  }
}

// ---- /s/{id} 열기 ----

const OPEN_SCRIPT = 'location.replace(document.getElementById("open").href)';
let scriptHash: Promise<string> | null = null;

function openScriptHash(): Promise<string> {
  scriptHash ??= crypto.subtle
    .digest("SHA-256", new TextEncoder().encode(OPEN_SCRIPT))
    .then((digest) => btoa(String.fromCharCode(...new Uint8Array(digest))));
  return scriptHash;
}

export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

async function page(status: number, title: string, head: string, body: string, script = false): Promise<Response> {
  const scriptSrc = script ? `'sha256-${await openScriptHash()}'` : "'none'";
  return new Response(
    `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
${head}<style>
:root{color-scheme:light dark}
body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;text-align:center;word-break:keep-all}
main{padding:24px 16px;max-width:360px}
h1{font-size:22px;margin:0 0 8px;overflow-wrap:anywhere}
p{margin:0 0 20px;line-height:1.6}
a{display:inline-block;padding:14px 22px;border:1.5px solid currentColor;border-radius:14px;color:inherit;font-weight:700;text-decoration:none}
</style>
</head>
<body><main>${body}</main>${script ? `<script>${OPEN_SCRIPT}</script>` : ""}</body>
</html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        // pages.dev 에서는 가장자리 캐시를 쓸 수 없고, 지워진 링크가 남아 보이지 않게 저장하지 않는다.
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex",
        "Content-Security-Policy": `default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src ${scriptSrc}; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
      },
    }
  );
}

const missingPage = () =>
  page(
    404,
    "리스트를 찾지 못했어요 | 고덕링크",
    "",
    '<h1>리스트를 찾지 못했어요</h1><p>주소가 잘렸거나 1년 넘게 열지 않아 지워진 링크예요. 보낸 사람에게 링크를 다시 받아 주세요.</p><a href="/">고덕링크 첫 화면</a>'
  );

const unavailablePage = (id: string | null) =>
  page(
    503,
    "잠시 뒤 다시 열어 주세요 | 고덕링크",
    "",
    `<h1>잠시 뒤 다시 열어 주세요</h1><p>지금은 리스트를 불러오지 못했어요. 링크는 그대로 쓸 수 있어요.</p><a href="${id ? `/s/${id}` : "/"}">${id ? "다시 열기" : "고덕링크 첫 화면"}</a>`
  );

function previewPage(origin: string, id: string, name: string, keys: string[]): Promise<Response> {
  const title = `${name || "고덕링크 리스트"} · ${keys.length}곳`;
  const about = `중국 여행 장소 ${keys.length}곳을 모은 리스트예요. 고덕지도로 바로 열 수 있어요.`;
  const meta = (property: string, content: string) => `<meta property="${property}" content="${escapeHtml(content)}">\n`;
  const target = buildShareUrl(origin, keys, name);
  return page(
    200,
    title,
    [
      meta("og:type", "website"),
      meta("og:site_name", "고덕링크"),
      meta("og:title", title),
      meta("og:description", about),
      meta("og:url", `${origin}/s/${id}`),
      meta("og:image", `${origin}/share.png`),
      meta("og:image:width", "1200"),
      meta("og:image:height", "630"),
      `<meta name="description" content="${escapeHtml(about)}">\n`,
    ].join(""),
    `<h1>${escapeHtml(name || "고덕링크 리스트")}</h1><p>${keys.length}곳을 담은 리스트로 가고 있어요.</p><a id="open" href="${escapeHtml(target)}">리스트 열기</a>`,
    true
  );
}

async function touch(db: Db, id: string, now: number): Promise<void> {
  try {
    await db
      .prepare("UPDATE shares SET last_opened_at = ? WHERE id = ? AND last_opened_at <= ?")
      .bind(now, id, now - SHARE_TOUCH_AFTER_MS)
      .run();
  } catch {
    logCode("share_touch_failed");
  }
}

/**
 * 짧은 주소를 연다. 켜는 날과 상관없이 늘 된다.
 * 302 로 넘기지 않는 까닭: 카카오톡 같은 미리보기에 리스트 이름과 곳 수를 보이려면 이 화면에 적혀 있어야 한다.
 */
export async function openShare(request: Request, env: AccountEnv, deps: Deps): Promise<Response> {
  const url = new URL(request.url);
  const config = readConfig(env);
  if (!config) return unavailablePage(null);
  if (url.origin !== config.appOrigin) return missingPage();
  if (request.method !== "GET" && request.method !== "HEAD") return missingPage();
  const id = /^\/s\/([^/]*)\/?$/.exec(url.pathname)?.[1].toLowerCase() ?? "";
  if (!SHARE_ID_PATTERN.test(id)) return missingPage();
  try {
    const row = await readRow(config.db, id);
    // 그사이 공개를 내린 장소는 빼고 센다. 하나도 안 남으면 없는 링크로 본다.
    const keys = row ? parseStoredList(row.place_keys).filter((key) => PLACE_KEY_SET.has(key)) : [];
    if (!row || keys.length === 0) return missingPage();
    const now = deps.now();
    if (now - row.last_opened_at >= SHARE_TOUCH_AFTER_MS) deps.waitUntil(touch(config.db, id, now));
    return previewPage(config.appOrigin, id, normalizeListName(row.name), keys);
  } catch (error) {
    logCode("failed", "share_open", isMissingTable(error) ? "db_no_table" : "unexpected");
    return unavailablePage(id);
  }
}
