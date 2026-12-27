// server/public/placeKeys.generated.ts 를 다시 만든다: npm run gen:place-keys
// 짧은 링크 서버(server/public/shares.ts)가 실제로 있는 장소 키만 받도록 공개 장소의 키를 적어 둔다.
// Cloudflare 함수는 data/ 를 읽을 수 없어서 만든 파일을 커밋해 둔다.
// 내용이 데이터와 어긋나면 server/public/placeKeys.test.ts 가 실패한다.
import fs from "node:fs";
import path from "node:path";
import { REGIONS } from "../src/lib/constants";
import type { Place } from "../src/lib/types";

const dataDir = path.join(process.cwd(), "data");
const readJson = (file: string): unknown => {
  try {
    return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : [];
  } catch {
    return [];
  }
};
const readArray = (file: string): Place[] => {
  const value = readJson(file);
  return Array.isArray(value) ? (value as Place[]) : [];
};

// src/lib/data.ts 와 같은 방법으로 읽는다: places.json 이 있으면 그것을, 없으면 place.json.
const dirs = fs
  .readdirSync(dataDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);
const regions = Array.from(new Set([...REGIONS.map((region) => region.id as string), ...dirs]));
const keys = regions.flatMap((region) => {
  const plural = readArray(path.join(dataDir, region, "places.json"));
  const list = plural.length > 0 ? plural : readArray(path.join(dataDir, region, "place.json"));
  return list
    .filter((place) => place.region === region && place.status === "published")
    .map((place) => `${place.region}/${place.slug}`);
});
const sorted = Array.from(new Set(keys)).sort();

const target = path.join(process.cwd(), "server", "public", "placeKeys.generated.ts");
const content = [
  "// npm run gen:place-keys 로 만든 파일이다. 손으로 고치지 않는다.",
  "// 공개 장소의 키(도시/slug). 짧은 링크 서버가 이 목록에 있는 장소만 받는다.",
  "export const PLACE_KEYS: readonly string[] = [",
  ...sorted.map((key) => `  ${JSON.stringify(key)},`),
  "];",
  "",
].join("\n");
fs.writeFileSync(target, content);
console.log(`wrote ${target} (${sorted.length} keys)`);
