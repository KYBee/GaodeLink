import fs from "node:fs";
import path from "node:path";
import { isDianpingUrl } from "../src/lib/dianping";

const REGION_TO_CITY: Record<string, string> = {
  shanghai: "310000",
  beijing: "110000",
  qingdao: "370200",
  yantai: "370600",
  dalian: "210200",
  xian: "610100",
  nanjing: "320100",
  chongqing: "500000",
  zhangjiajie: "430800",
  chengdu: "510100",
  shenzhen: "440300",
  guangzhou: "440100",
  yanji: "222400",
  harbin: "230100",
  jinan: "370100",
};

const VALID_CATEGORIES = new Set(["travel", "food", "mart"]);
const VALID_STATUSES = new Set(["draft", "published"]);
const OFFICIAL_AMAP_HOST = "uri.amap.com";

interface PlaceLike {
  id?: unknown;
  slug?: unknown;
  region?: unknown;
  region_code?: unknown;
  category?: unknown;
  name_ko?: unknown;
  name_zh?: unknown;
  tags?: unknown;
  status?: unknown;
  amap_uri?: unknown;
  amap_search_keyword?: unknown;
  amap_search_hint?: unknown;
  dianping_url?: unknown;
  address_zh?: unknown;
}

function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readJson(filePath: string): unknown {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function getPlaceFiles(rootDir: string): string[] {
  const dataDir = path.join(rootDir, "data");
  return fs
    .readdirSync(dataDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join(dataDir, entry.name, "place.json"))
    .filter((filePath) => fs.existsSync(filePath))
    .sort();
}

function hasUnsafeSearchText(value: string): boolean {
  return /[\n\r\t<>"'`{}|\\^\[\]&]/.test(value);
}

function validateAmapUri(uri: string): string | undefined {
  try {
    const parsed = new URL(uri);
    const pathname = parsed.pathname.replace(/\/+$/, "") || "/";
    if (parsed.protocol !== "https:") {
      return "amap_uri must use https";
    }
    if (parsed.hostname !== OFFICIAL_AMAP_HOST) {
      return `amap_uri host must be ${OFFICIAL_AMAP_HOST}`;
    }
    if (pathname !== "/search") {
      return "amap_uri path must be /search";
    }
    if (!toText(parsed.searchParams.get("keyword"))) {
      return "search amap_uri must include keyword";
    }
    return undefined;
  } catch {
    return "amap_uri must be a valid URL";
  }
}

function validatePlace(
  filePath: string,
  index: number,
  place: PlaceLike
): string[] {
  const fileRegion = path.basename(path.dirname(filePath));
  const id = toText(place.id) || `index:${index}`;
  const prefix = `${path.relative(process.cwd(), filePath)} ${id}`;
  const errors: string[] = [];

  for (const key of ["id", "slug", "region", "category", "name_ko", "name_zh", "status"]) {
    if (!toText(place[key as keyof PlaceLike])) {
      errors.push(`${prefix}: missing ${key}`);
    }
  }

  if (!Array.isArray(place.tags)) {
    errors.push(`${prefix}: tags must be an array`);
  }

  const region = toText(place.region);
  if (region && region !== fileRegion) {
    errors.push(`${prefix}: region '${region}' does not match directory '${fileRegion}'`);
  }

  const expectedCity = REGION_TO_CITY[fileRegion];
  const regionCode = toText(place.region_code);
  if (expectedCity && regionCode && regionCode !== expectedCity) {
    errors.push(`${prefix}: region_code '${regionCode}' should be '${expectedCity}'`);
  }

  const category = toText(place.category);
  if (category && !VALID_CATEGORIES.has(category)) {
    errors.push(`${prefix}: unsupported category '${category}'`);
  }

  const status = toText(place.status);
  if (status && !VALID_STATUSES.has(status)) {
    errors.push(`${prefix}: unsupported status '${status}'`);
  }

  for (const key of ["amap_search_keyword", "amap_search_hint"] as const) {
    const value = toText(place[key]);
    if (value && hasUnsafeSearchText(value)) {
      errors.push(`${prefix}: ${key} contains unsafe search characters`);
    }
  }

  const uri = toText(place.amap_uri);
  if (uri) {
    const uriError = validateAmapUri(uri);
    if (uriError) errors.push(`${prefix}: ${uriError}`);
  }

  if (place.dianping_url !== undefined && place.dianping_url !== null) {
    if (typeof place.dianping_url !== "string" || !isDianpingUrl(place.dianping_url.trim())) {
      errors.push(`${prefix}: dianping_url must be an https dianping.com or dpurl.cn link, or null`);
    }
  }

  if (place.address_zh !== undefined) {
    const address = typeof place.address_zh === "string" ? place.address_zh : "";
    if (!address.trim() || address !== address.trim() || address.length > 120 || /[\n\r]/.test(address) || !/[\u4e00-\u9fff]/.test(address)) {
      errors.push(`${prefix}: address_zh must be a one-line Chinese address (up to 120 characters)`);
    }
  }

  return errors;
}

function main() {
  const rootDir = process.cwd();
  const files = getPlaceFiles(rootDir);
  const errors: string[] = [];
  let count = 0;

  for (const filePath of files) {
    const parsed = readJson(filePath);
    if (!Array.isArray(parsed)) {
      errors.push(`${path.relative(rootDir, filePath)}: expected a JSON array`);
      continue;
    }

    parsed.forEach((item, index) => {
      count += 1;
      if (!isPlainObject(item)) {
        errors.push(`${path.relative(rootDir, filePath)} index:${index}: expected object`);
        return;
      }
      errors.push(...validatePlace(filePath, index, item));
    });
  }

  if (errors.length > 0) {
    console.error(`Data validation failed: ${errors.length} issue(s)`);
    for (const error of errors) console.error(`- ${error}`);
    process.exit(1);
  }

  console.log(`Data validation passed: ${count} place(s) checked`);
}

main();
