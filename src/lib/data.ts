import type { Brand, CategoryId, Place, RegionId, Source } from "./types";
import placesData from "../../data/shanghai/places.json";
import brandsData from "../../data/shanghai/brands.json";
import sourcesData from "../../data/shanghai/sources.json";

export const places = placesData as Place[];
export const brands = brandsData as Brand[];
export const sources = sourcesData as Source[];

export const publishedPlaces = places.filter(
  (place) => place.status === "published"
);

export function getPlaceBySlug(
  regionOrSlug: RegionId | string,
  slug?: string
): Place | undefined {
  if (slug) {
    const region = regionOrSlug as RegionId;
    return places.find((place) => place.region === region && place.slug === slug);
  }
  const onlySlug = regionOrSlug as string;
  return places.find((place) => place.slug === onlySlug);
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
