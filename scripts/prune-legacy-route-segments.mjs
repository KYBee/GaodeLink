// Cloudflare Pages는 한 번에 올릴 수 있는 파일이 2만 개까지다.
// /place/{id|slug} 와 /go/{id|slug} 는 예전에 공유된 주소를 열어 주는 호환 경로라 사이트 안에서 링크하지 않는다.
// 그래서 이 경로들의 화면 이동용 조각 파일(out/place/{key}/__next.*.txt)은 쓰이지 않으므로 빌드 후 지운다.
// 페이지 자체(.html)와 전체 데이터(.txt)는 남기므로 주소를 직접 열면 그대로 동작한다.
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const outDir = join(process.cwd(), "out");
let removed = 0;
for (const route of ["place", "go"]) {
  const dir = join(outDir, route);
  if (!existsSync(dir)) continue;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const target = join(dir, entry.name);
    removed += readdirSync(target, { recursive: true }).length;
    rmSync(target, { recursive: true, force: true });
  }
}
console.log(`legacy route segment files removed: ${removed}`);
