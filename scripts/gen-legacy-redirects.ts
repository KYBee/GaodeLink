// public/_redirects 를 다시 만든다: npm run gen:redirects
// Cloudflare Pages 빌드는 npm 의 pre/postbuild 를 돌리지 않으므로 만든 파일을 커밋해 둔다.
// 내용이 데이터와 어긋나면 src/lib/legacyRedirects.test.ts 가 실패한다.
import fs from "node:fs";
import path from "node:path";
import { REGIONS } from "../src/lib/constants";
import { buildLegacyRedirects } from "../src/lib/legacyRedirects";
import type { Place } from "../src/lib/types";

const dataDir = path.join(process.cwd(), "data");
const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, "utf8")) as T;

const legacyKeys = new Set(readJson<string[]>(path.join(dataDir, "legacy-place-keys.json")));
// src/lib/data.ts 와 같은 순서(REGIONS 순서, 그다음 나머지 폴더)로 읽는다.
// 여러 도시에 같은 slug 가 있으면(예: miniso) 예전 페이지처럼 이 순서상 첫 장소로 보낸다.
const dirs = fs
  .readdirSync(dataDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const regions = Array.from(new Set([...REGIONS.map((region) => region.id), ...dirs]));
const places = regions.flatMap((region) => {
  const file = path.join(dataDir, region, "place.json");
  if (!fs.existsSync(file)) return [];
  return readJson<Place[]>(file).filter((place) => place.region === region);
});

const target = path.join(process.cwd(), "public", "_redirects");
const content = buildLegacyRedirects(places, legacyKeys);
fs.writeFileSync(target, content);
console.log(`wrote ${target} (${content.trim().split("\n").filter((line) => !line.startsWith("#")).length} rules)`);
