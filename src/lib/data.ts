import "server-only";
import fs from "node:fs";
import path from "node:path";
import { parseBundles, type Bundle } from "./bundles";
import { CATEGORY_LABELS, REGION_LABELS, REGION_SEARCH_ALIASES, REGIONS } from "./constants";
import { resolveLegacyKeys } from "./legacyRedirects";
import { placeKey } from "./mylist";
import type { SearchItem } from "./search";
import { placeCanonicalPath } from "./seo";
import type { Brand, CategoryId, Place, RegionId, Source } from "./types";

type RawPlace = Omit<Place, "category"> & { category: CategoryId | "shopping" };

function readJsonArray<T>(filePath: string): T[] {
  try {
    if (!fs.existsSync(filePath)) return [];
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function readRegionPlaces(region: RegionId): Place[] {
  const baseDir = path.join(process.cwd(), "data", region);
  const pluralPath = path.join(baseDir, "places.json");
  const singularPath = path.join(baseDir, "place.json");

  const pluralList = readJsonArray<RawPlace>(pluralPath);
  const list =
    pluralList.length > 0 ? pluralList : readJsonArray<RawPlace>(singularPath);

  return list
    .filter((place) => place.region === region)
    .map((place) => ({
      ...place,
      category:
        place.category === "shopping" ? ("mart" as CategoryId) : place.category,
    }));
}

function readDataRegionIds(): RegionId[] {
  const dataDir = path.join(process.cwd(), "data");
  try {
    const entries = fs.readdirSync(dataDir, { withFileTypes: true });
    const fromDirs = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name as RegionId);

    const knownOrder = REGIONS.map((region) => region.id);
    const merged = new Set<RegionId>([...knownOrder, ...fromDirs]);
    return Array.from(merged);
  } catch {
    return REGIONS.map((region) => region.id);
  }
}

// 예전 주소(/place/{id|slug}, /go/{id|slug})를 열어 줄 장소 키 목록.
// 새 도시를 넣기 전(2026-12-14) 공개돼 있던 장소만 담는다. 이후 추가한 장소는 이 주소가 공유된 적이 없다.
// 이 주소들은 public/_redirects 로 넘긴다(src/lib/legacyRedirects.ts).
export const legacyPlaceKeySet = new Set(
  readJsonArray<string>(path.join(process.cwd(), "data", "legacy-place-keys.json"))
);

export const places = readDataRegionIds().flatMap((region) =>
  readRegionPlaces(region)
);
export const brands = readJsonArray<Brand>(
  path.join(process.cwd(), "data", "shanghai", "brands.json")
);
export const sources = readJsonArray<Source>(
  path.join(process.cwd(), "data", "shanghai", "sources.json")
);

export const publishedPlaces = places.filter(
  (place) => place.status === "published"
);

export function getPublishedRegions(): RegionId[] {
  const set = new Set<RegionId>();
  for (const place of publishedPlaces) {
    if (place.region) set.add(place.region);
  }
  return Array.from(set);
}

export function getPublishedRegionCategoryPairs(): Array<{
  region: RegionId;
  category: CategoryId;
}> {
  const seen = new Set<string>();
  const pairs: Array<{ region: RegionId; category: CategoryId }> = [];
  for (const place of publishedPlaces) {
    const key = `${place.region}::${place.category}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pairs.push({ region: place.region, category: place.category });
  }
  return pairs;
}

export function getPlaceBySlug(
  regionOrSlug: RegionId | string,
  slug?: string
): Place | undefined {
  if (slug) {
    const region = regionOrSlug as RegionId;
    const normalized = normalizeSlugForRegion(region, slug);
    return places.find(
      (place) => place.region === region && place.slug === normalized
    );
  }
  const onlySlug = regionOrSlug as string;
  return resolvePlaceBySlugInput(onlySlug).place;
}

export function getPublishedPlacesByRegion(region: RegionId): Place[] {
  return publishedPlaces.filter((place) => place.region === region);
}

export function getPlacesByRegionCategory(
  region: RegionId,
  category: CategoryId
): Place[] {
  return publishedPlaces.filter(
    (place) => place.region === region && place.category === category
  );
}

export function getPlacesByCategory(category: CategoryId): Place[] {
  return publishedPlaces.filter((place) => place.category === category);
}

/** 예전 주소 키 → 그 주소가 보여 주던 공개 장소. /go 페이지와 public/_redirects 가 같은 규칙을 쓴다. */
export function getLegacyKeyTargets(): Map<string, Place> {
  return resolveLegacyKeys(places, legacyPlaceKeySet);
}

export function getBrandById(id: string): Brand | undefined {
  return brands.find((brand) => brand.id === id);
}

export function getPlaceById(id: string): Place | undefined {
  return places.find((place) => place.id === id);
}

export function getSourcesByIds(ids?: string[]): Source[] {
  if (!ids || ids.length === 0) return [];
  const set = new Set(ids);
  return sources.filter((source) => set.has(source.id));
}

function hasKnownRegionPrefix(slug: string): boolean {
  if (!slug) return false;
  const regionsInData = new Set(places.map((place) => place.region));
  for (const region of regionsInData) {
    if (slug.startsWith(`${region}-`)) return true;
  }
  return false;
}

export function normalizeLegacySlug(slug: string): string {
  if (!slug) return slug;
  if (hasKnownRegionPrefix(slug)) return slug;
  const legacyShanghaiSlug = `shanghai-${slug}`;
  const exists = places.some((place) => place.slug === legacyShanghaiSlug);
  return exists ? legacyShanghaiSlug : slug;
}

export function normalizeSlugForRegion(region: RegionId, slug: string): string {
  if (!slug) return slug;
  if (hasKnownRegionPrefix(slug)) return slug;
  if (region !== "shanghai") return slug;
  const candidate = `shanghai-${slug}`;
  const exists = places.some(
    (place) => place.region === "shanghai" && place.slug === candidate
  );
  return exists ? candidate : slug;
}

export function resolvePlaceBySlugInput(slug: string): {
  place?: Place;
  canonicalSlug: string;
  wasLegacySlug: boolean;
} {
  const canonicalSlug = normalizeLegacySlug(slug);
  const place = places.find((item) => item.slug === canonicalSlug);
  return {
    place,
    canonicalSlug,
    wasLegacySlug: canonicalSlug !== slug,
  };
}

export function getRegionDirectoryCards(): Array<{
  id: string;
  label_ko: string;
  label_zh: string;
  tagline: string;
}> {
  const publishedRegionSet = new Set(getPublishedRegions());
  const known = REGIONS.filter((region) => publishedRegionSet.has(region.id));
  const knownIds = new Set(known.map((item) => item.id));

  const unknown = Array.from(publishedRegionSet)
    .filter((id) => !knownIds.has(id))
    .sort()
    .map((id) => ({
      id,
      label_ko: id,
      label_zh: id.toUpperCase(),
      tagline: "카테고리별 대표 지점을 확인하세요",
    }));

  return [...known, ...unknown];
}

// ── 묶음 ──────────────────────────────────────────────

// 화면 테스트(e2e)는 GAODELINK_BUNDLES_FILE로 연습용 묶음 파일을 넣어 빌드한다. 실제 사이트는 data/bundles.json만 읽는다.
const bundlesFile = process.env.GAODELINK_BUNDLES_FILE
  ? path.resolve(process.cwd(), process.env.GAODELINK_BUNDLES_FILE)
  : path.join(process.cwd(), "data", "bundles.json");

const rawBundles = (() => {
  try {
    return JSON.parse(fs.readFileSync(bundlesFile, "utf8"));
  } catch {
    return [];
  }
})();

export const bundles: Bundle[] = parseBundles(
  rawBundles,
  new Set(publishedPlaces.map((place) => placeKey(place)))
);

export function getBundlesByRegion(region: RegionId): Bundle[] {
  return bundles.filter((bundle) => bundle.region === region);
}

export function getBundle(region: RegionId, id: string): Bundle | undefined {
  return bundles.find((bundle) => bundle.region === region && bundle.id === id);
}

/** 묶음에 든 장소를 묶음 순서대로 돌려준다. */
export function getBundlePlaces(bundle: Bundle): Place[] {
  const byKey = new Map(publishedPlaces.map((place) => [placeKey(place), place]));
  return bundle.places
    .map((key) => byKey.get(key))
    .filter((place): place is Place => Boolean(place));
}

// ── 검색 ──────────────────────────────────────────────

/** 장소의 다른 이름에 도시의 다른 이름을 더한다. 둘 다 없으면 비워 둔다. */
function withRegionAliases(place: Place): string[] | undefined {
  const names = [...(place.search_aliases ?? []), ...(REGION_SEARCH_ALIASES[place.region] ?? [])];
  return names.length > 0 ? names : undefined;
}

/** 검색 화면에 넘길 가벼운 장소 목록 */
export function getSearchItems(): SearchItem[] {
  return publishedPlaces.map((place) => ({
    key: placeKey(place),
    href: placeCanonicalPath(place),
    region: place.region,
    region_code: place.region_code,
    category: place.category,
    name_ko: place.name_ko,
    name_zh: place.name_zh,
    short_desc: place.short_desc,
    tags: place.tags,
    is_chain: place.is_chain,
    amap_search_keyword: place.amap_search_keyword,
    amap_search_city: place.amap_search_city,
    amap_search_hint: place.amap_search_hint,
    search_aliases: withRegionAliases(place),
    context: `${REGION_LABELS[place.region] ?? place.region} · ${CATEGORY_LABELS[place.category]}`,
  }));
}

// ── 블로그 ────────────────────────────────────────────

/** 블로그 글이 하나라도 있으면 머리말에 '블로그' 메뉴를 보인다. (블로그 PR이 아직 안 들어왔을 때 빈 링크를 막는다) */
export function hasBlogPosts(): boolean {
  try {
    const dir = path.join(process.cwd(), "content", "blog");
    return fs.readdirSync(dir).some((name) => name.endsWith(".md"));
  } catch {
    return false;
  }
}
