import { hasOpened, koreaDay, parseOpenDate } from "../../src/lib/openDate";
import { buildShareUrl, normalizeKeys, normalizeListName, parseStoredList } from "../../src/lib/mylist";
import { isShareId, SHARE_ID_LENGTH } from "../../src/lib/shareId";
import { readConfig, type AccountConfig, type AccountEnv, type Deps } from "../account/config";
import type { Db } from "../account/db";
import { fail, json, logCode } from "../account/http";
import { DAY_MS } from "../account/sessions";

export const NEW_SHARES_PER_DAY = 5000;
export const KEEP_MS = 365 * DAY_MS;
/** 열 때마다 쓰지 않게, 마지막으로 적은 지 이만큼 지났을 때만 다시 적는다. */
const TOUCH_AFTER_MS = 30 * DAY_MS;
const CLEAN_UP_SHARES = 20;
/** 헷갈리는 글자(i, l, o, u)를 뺀 32자. 주소 끝에 문장 부호가 오지 않아 메신저가 링크를 자르지 않는다. */
const ALPHABET = "0123456789abcdefghjkmnpqrstvwxyz";

/** 같은 리스트는 늘 같은 주소가 된다. 여러 번 눌러도 줄이 늘지 않는다. */
export async function shareIdOf(name: string, placeKeys: string): Promise<string> {
  const bytes = new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`share.v1.${JSON.stringify([name, placeKeys])}`))
  );
  return Array.from(bytes.slice(0, SHARE_ID_LENGTH), (byte) => ALPHABET[byte % 32]).join("");
}

export async function createShare(
  { db, env }: AccountConfig,
  deps: Deps,
  body: Record<string, unknown>
): Promise<Response> {
  const now = deps.now();
  if (!hasOpened(parseOpenDate(env.NEXT_PUBLIC_SHARE_LINKS_FROM), now)) return fail("not_found");
  const { name, keys } = body;
  if (typeof name !== "string" || !Array.isArray(keys) || keys.length === 0) return fail("bad_request");
  if (normalizeKeys(keys, { resolveAliases: false }).length !== keys.length) return fail("bad_request");
  const cleanName = normalizeListName(name);
  const placeKeys = JSON.stringify(normalizeKeys(keys));
  const id = await shareIdOf(cleanName, placeKeys);

  // 누군가 마구 만들어도 계정 리스트를 저장할 하루 쓰기 한도가 남게, 새 링크는 하루에 정한 만큼만 만든다.
  // 한도에 걸리면 화면은 저장하지 않는 긴 링크를 쓴다.
  const day = koreaDay(now);
  const { meta } = await db
    .prepare(
      `INSERT INTO shares (id, name, place_keys, last_opened_at)
       SELECT ?, ?, ?, ?
       WHERE COALESCE((SELECT total FROM daily_counts WHERE day = ? AND kind = 'made' AND source = 'other'), 0) < ?
       ON CONFLICT (id) DO NOTHING`
    )
    .bind(id, cleanName, placeKeys, now, day, NEW_SHARES_PER_DAY)
    .run();
  if (meta.changes > 0) {
    await db
      .prepare(
        `INSERT INTO daily_counts (day, kind, source, total) VALUES (?, 'made', 'other', 1)
         ON CONFLICT (day, kind, source) DO UPDATE SET total = total + 1`
      )
      .bind(day)
      .run();
    deps.waitUntil(cleanUpShares(db, now));
    return json({ id });
  }
  // 이미 있던 같은 리스트면 그 주소를 쓴다. 없으면 오늘 만들 수 있는 만큼을 다 쓴 것이다.
  return (await readShare(db, id)) ? json({ id }) : fail("too_many_writes");
}

async function readShare(db: Db, id: string): Promise<{ name: string; keys: string[]; lastOpenedAt: number } | null> {
  const row = await db
    .prepare("SELECT name, place_keys, last_opened_at FROM shares WHERE id = ?")
    .bind(id)
    .first<{ name: string; place_keys: string; last_opened_at: number }>();
  return row && { name: row.name, keys: parseStoredList(row.place_keys), lastOpenedAt: row.last_opened_at };
}

async function touchShare(db: Db, id: string, now: number): Promise<void> {
  try {
    await db.prepare("UPDATE shares SET last_opened_at = ? WHERE id = ?").bind(now, id).run();
  } catch {
    logCode("share_touch_failed");
  }
}

/** Pages 에는 예약 실행이 없어서 새 링크를 만들 때마다 오래된 것을 조금씩 지운다. */
async function cleanUpShares(db: Db, now: number): Promise<void> {
  try {
    await db
      .prepare(
        "DELETE FROM shares WHERE id IN (SELECT id FROM shares WHERE last_opened_at < ? ORDER BY last_opened_at LIMIT ?)"
      )
      .bind(now - KEEP_MS, CLEAN_UP_SHARES)
      .run();
  } catch {
    logCode("share_clean_up_failed");
  }
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function page(status: number, title: string, head: string, body: string): Response {
  return new Response(
    `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
${head}
<style>
:root{color-scheme:light dark}
body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;text-align:center;word-break:keep-all}
main{padding:24px;max-width:360px}
h1{font-size:22px;margin:0 0 8px}
p{margin:0 0 20px;line-height:1.6}
a{display:inline-block;padding:14px 22px;border:1.5px solid currentColor;border-radius:14px;color:inherit;font-weight:700;text-decoration:none}
</style>
</head>
<body><main>${body}</main></body>
</html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    }
  );
}

const missingPage = () =>
  page(
    404,
    "리스트를 찾지 못했어요 | 고덕링크",
    "",
    '<h1>리스트를 찾지 못했어요</h1><p>주소가 잘렸거나 오래 열지 않아 지워진 링크예요. 보낸 사람에게 링크를 다시 받아 주세요.</p><a href="/">고덕링크 첫 화면</a>'
  );

/**
 * 짧은 주소(/s/…)를 연다. 담긴 장소를 예전과 같은 /list?p=… 주소로 풀어서 넘긴다.
 * 302 로 넘기지 않는 까닭: 카카오톡 미리보기에 리스트 이름과 곳 수를 보여 주려면 이 화면에 적혀 있어야 한다.
 */
export async function openShare(request: Request, env: AccountEnv, deps: Deps): Promise<Response> {
  const config = readConfig(env);
  const url = new URL(request.url);
  const id = url.pathname.replace(/^\/s\//, "").replace(/\/$/, "").toLowerCase();
  if (!config || url.origin !== config.appOrigin || !isShareId(id)) return missingPage();
  if (request.method !== "GET" && request.method !== "HEAD") return missingPage();
  try {
    const share = await readShare(config.db, id);
    if (!share || share.keys.length === 0) return missingPage();
    const now = deps.now();
    if (now - share.lastOpenedAt > TOUCH_AFTER_MS) deps.waitUntil(touchShare(config.db, id, now));

    const title = share.name || "중국 여행 리스트";
    const about = `중국 여행 장소 ${share.keys.length}곳을 모은 리스트예요. 고덕지도로 바로 열 수 있어요.`;
    const meta = (property: string, content: string) =>
      `<meta property="${property}" content="${escapeHtml(content)}">`;
    const target = buildShareUrl(config.appOrigin, share.keys, share.name);
    return page(
      200,
      `${title} | 고덕링크`,
      [
        meta("og:type", "website"),
        meta("og:site_name", "고덕링크"),
        meta("og:title", `${title} (${share.keys.length}곳)`),
        meta("og:description", about),
        meta("og:url", `${config.appOrigin}/s/${id}`),
        meta("og:image", `${config.appOrigin}/share.png`),
      ].join("\n"),
      `<h1>${escapeHtml(title)}</h1><p>${about}</p><a id="open" href="${escapeHtml(target)}">리스트 열기</a>
<script>location.replace(document.getElementById("open").href)</script>`
    );
  } catch {
    logCode("failed", "share_open");
    return page(
      503,
      "잠시 뒤 다시 열어 주세요 | 고덕링크",
      "",
      `<h1>지금은 리스트를 못 불러왔어요</h1><p>잠시 뒤 다시 열어 주세요. 링크는 그대로 쓸 수 있어요.</p><a href="/s/${id}">다시 열기</a>`
    );
  }
}
