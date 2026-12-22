// 빌드 결과(out/)를 Cloudflare Pages 처럼 띄운다: public/_redirects 규칙까지 따른다.
// npm run preview  (e2e 는 npm run preview -- -l tcp://127.0.0.1:4179)
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

// 시험에서 로그인을 끈 빌드와 켠 빌드를 함께 띄울 때만 OUT_DIR 로 폴더를 바꾼다.
const root = join(process.cwd(), process.env.OUT_DIR ?? "out");
const listenArg = process.argv[process.argv.indexOf("-l") + 1];
const listen = new URL(process.argv.includes("-l") && listenArg ? listenArg : "tcp://127.0.0.1:3000");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".gz": "application/gzip",
};

// _redirects: "출발 도착 상태" 한 줄에 하나. 출발에 :이름 자리표시가 있으면 도착의 같은 :이름에 넣는다.
const redirects = existsSync(join(root, "_redirects"))
  ? readFileSync(join(root, "_redirects"), "utf8")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#"))
      .map((line) => {
        const [from, to, status = "302"] = line.split(/\s+/);
        return { from: from.split("/"), to, status: Number(status) };
      })
  : [];

function matchRedirect(pathname) {
  const parts = pathname.split("/");
  for (const rule of redirects) {
    if (rule.from.length !== parts.length) continue;
    const values = {};
    const ok = rule.from.every((segment, i) => {
      if (segment.startsWith(":")) {
        if (!parts[i]) return false;
        values[segment.slice(1)] = parts[i];
        return true;
      }
      return segment === parts[i];
    });
    if (ok) return { status: rule.status, location: rule.to.replace(/:(\w+)/g, (m, name) => values[name] ?? m) };
  }
  return null;
}

function findFile(pathname) {
  const base = normalize(join(root, decodeURIComponent(pathname)));
  if (!base.startsWith(root)) return null;
  for (const candidate of [base, `${base}.html`, join(base, "index.html")]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
}

createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : url.pathname;
  const redirect = matchRedirect(pathname);
  if (redirect) {
    res.writeHead(redirect.status, { Location: redirect.location });
    res.end();
    return;
  }
  const file = findFile(pathname);
  const status = file ? 200 : 404;
  const body = file ?? join(root, "404.html");
  res.writeHead(status, { "Content-Type": TYPES[extname(body)] ?? "application/octet-stream" });
  createReadStream(body).pipe(res);
}).listen(Number(listen.port), listen.hostname, () => {
  console.log(`serving out/ on http://${listen.hostname}:${listen.port}`);
});
