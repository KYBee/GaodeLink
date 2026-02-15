import "server-only";
import fs from "node:fs";
import path from "node:path";
import { REGIONS } from "./constants";
import type { Brand, CategoryId, Place, RegionId, Source } from "./types";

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

  const pluralList = readJsonArray<Place>(pluralPath);
  const list =
    pluralList.length > 0 ? pluralList : readJsonArray<Place>(singularPath);

  return list.filter((place) => place.region === region);
}

export const places = REGIONS.flatMap((region) => readRegionPlaces(region.id));
export const brands = readJsonArray<Brand>(
  path.join(process.cwd(), "data", "shanghai", "brands.json")
);
export const sources = readJsonArray<Source>(
  path.join(process.cwd(), "data", "shanghai", "sources.json")
);

export const publishedPlaces = places.filter(
  (place) => place.status === "published"
);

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

export function getSourcesByIds(ids?: string[]): Source[] {
  if (!ids || ids.length === 0) return [];
  const set = new Set(ids);
  return sources.filter((source) => set.has(source.id));
}

function hasKnownRegionPrefix(slug: string): boolean {
  if (!slug) return false;
  return REGIONS.some((region) => slug.startsWith(`${region.id}-`));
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
