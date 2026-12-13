// Cloudflare Pages Function: /api/review
// 블로그 미리보기 리뷰 의견을 D1(바인딩 이름 DB)에 저장하고 돌려준다.
// 운영 주소에서는 404, 리뷰 키가 없으면 401. 사용법은 docs/09_BLOG_REVIEW.md.
import {
  isReviewHost,
  isReviewKey,
  isReviewStatus,
  parseReviewInput,
  type ReviewComment,
} from "../../src/lib/review";

interface D1Result<T> {
  results: T[];
}
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T>(): Promise<D1Result<T>>;
  first<T>(): Promise<T | null>;
  run(): Promise<unknown>;
}
interface D1Database {
  prepare(sql: string): D1Statement;
}
interface Env {
  DB?: D1Database;
}
interface Context {
  request: Request;
  env: Env;
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS review_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL,
  anchor TEXT NOT NULL,
  quote TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
)`;

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}

async function guard({ request, env }: Context): Promise<{ db: D1Database } | Response> {
  const url = new URL(request.url);
  if (!isReviewHost(url.hostname)) return json({ error: "not found" }, 404);
  const key = request.headers.get("x-review-key") ?? url.searchParams.get("key");
  if (!(await isReviewKey(key))) return json({ error: "리뷰 키가 맞지 않아요" }, 401);
  if (!env.DB) return json({ error: "D1 바인딩(DB)이 아직 없어요. docs/09_BLOG_REVIEW.md 참고" }, 503);
  await env.DB.prepare(SCHEMA).run();
  return { db: env.DB };
}

/** GET /api/review?slug=…&status=open|done  (slug를 빼면 전체 글) */
export async function onRequestGet(context: Context): Promise<Response> {
  const ok = await guard(context);
  if (ok instanceof Response) return ok;
  const url = new URL(context.request.url);
  const slug = url.searchParams.get("slug");
  const status = url.searchParams.get("status");
  const where: string[] = [];
  const values: unknown[] = [];
  if (slug) {
    where.push("slug = ?");
    values.push(slug);
  }
  if (isReviewStatus(status)) {
    where.push("status = ?");
    values.push(status);
  }
  const sql = `SELECT * FROM review_comments ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY slug, id`;
  const { results } = await ok.db.prepare(sql).bind(...values).all<ReviewComment>();
  return json({ comments: results });
}

/** POST /api/review  {slug, anchor, quote, body} */
export async function onRequestPost(context: Context): Promise<Response> {
  const ok = await guard(context);
  if (ok instanceof Response) return ok;
  const input = parseReviewInput(await context.request.json().catch(() => null));
  if (typeof input === "string") return json({ error: input }, 400);
  const row = await ok.db
    .prepare("INSERT INTO review_comments (slug, anchor, quote, body) VALUES (?, ?, ?, ?) RETURNING *")
    .bind(input.slug, input.anchor, input.quote, input.body)
    .first<ReviewComment>();
  return json({ comment: row }, 201);
}

/** PATCH /api/review  {id, status: "open" | "done"}  — 반영한 의견을 done으로 바꾼다. */
export async function onRequestPatch(context: Context): Promise<Response> {
  const ok = await guard(context);
  if (ok instanceof Response) return ok;
  const input = (await context.request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  if (!input || typeof input.id !== "number" || !isReviewStatus(input.status)) {
    return json({ error: "id(숫자)와 status(open|done)가 필요해요" }, 400);
  }
  const row = await ok.db
    .prepare("UPDATE review_comments SET status = ? WHERE id = ? RETURNING *")
    .bind(input.status, input.id)
    .first<ReviewComment>();
  return row ? json({ comment: row }) : json({ error: "없는 의견이에요" }, 404);
}

/** DELETE /api/review?id=…  — 화면에서 잘못 쓴 의견 지우기 */
export async function onRequestDelete(context: Context): Promise<Response> {
  const ok = await guard(context);
  if (ok instanceof Response) return ok;
  const id = Number(new URL(context.request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id < 1) return json({ error: "id가 필요해요" }, 400);
  await ok.db.prepare("DELETE FROM review_comments WHERE id = ?").bind(id).run();
  return json({ deleted: id });
}
