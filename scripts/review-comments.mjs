#!/usr/bin/env node
// 블로그 미리보기 리뷰 의견 읽기/반영 표시. 사용법은 docs/09_BLOG_REVIEW.md.
//   GAODELINK_REVIEW_KEY=… node scripts/review-comments.mjs [slug]          남은 의견을 글별로 출력
//   GAODELINK_REVIEW_KEY=… node scripts/review-comments.mjs --all [slug]    반영 완료 포함
//   GAODELINK_REVIEW_KEY=… node scripts/review-comments.mjs --done 3 5      3번, 5번을 반영 완료로
//   GAODELINK_REVIEW_KEY=… node scripts/review-comments.mjs --json          JSON 그대로
const base = (process.env.GAODELINK_REVIEW_URL ?? "https://preview-blog-all.gaodelink.pages.dev").replace(/\/$/, "");
const key = process.env.GAODELINK_REVIEW_KEY;
if (!key) {
  console.error("GAODELINK_REVIEW_KEY 환경 변수가 필요해요");
  process.exit(1);
}
const args = process.argv.slice(2);
const headers = { "content-type": "application/json", "x-review-key": key };

async function call(method, query = "", body) {
  const response = await fetch(`${base}/api/review${query}`, { method, headers, body: body && JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${response.status} ${data.error ?? ""}`);
  return data;
}

if (args[0] === "--done" || args[0] === "--open") {
  const status = args[0].slice(2);
  for (const id of args.slice(1).map(Number)) {
    await call("PATCH", "", { id, status });
    console.log(`#${id} → ${status}`);
  }
} else {
  const all = args.includes("--all");
  const slug = args.find((arg) => !arg.startsWith("--"));
  const params = new URLSearchParams();
  if (slug) params.set("slug", slug);
  if (!all) params.set("status", "open");
  const { comments } = await call("GET", `?${params}`);
  if (args.includes("--json")) {
    console.log(JSON.stringify(comments, null, 2));
  } else if (!comments.length) {
    console.log("의견 없음");
  } else {
    let current = "";
    for (const c of comments) {
      if (c.slug !== current) {
        current = c.slug;
        console.log(`\n## ${c.slug}  (${base}/blog/${c.slug})`);
      }
      const where = c.anchor === "post" ? "글 전체" : c.anchor.toUpperCase();
      console.log(`- #${c.id} [${where}]${c.status === "done" ? " (반영 완료)" : ""} ${c.quote ? `「${c.quote.slice(0, 60)}」` : ""}`);
      console.log(`  → ${c.body.replace(/\n/g, "\n    ")}`);
    }
  }
}
