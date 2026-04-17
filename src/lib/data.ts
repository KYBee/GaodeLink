import "server-only";
import fs from "node:fs";
import path from "node:path";
import { REGIONS } from "./constants";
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
