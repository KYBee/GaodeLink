import type { Place } from "./types";

export type AmapSearchPlaceInput = Pick<
  Place,
  | "region"
  | "region_code"
  | "name_ko"
  | "name_zh"
  | "amap_search_keyword"
  | "amap_search_city"
  | "amap_search_hint"
>;

function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function resolveBaseKeyword(place: AmapSearchPlaceInput): string {
  return (
    toText(place.amap_search_keyword) ||
    toText(place.name_zh) ||
    toText(place.name_ko)
  );
}

function resolveCity(place: AmapSearchPlaceInput): string {
  const regionCode = toText(place.region_code);
  if (regionCode) return regionCode;
  const explicitCity = toText(place.amap_search_city);
  if (explicitCity) return explicitCity;

  console.warn(
    `[amap] Missing city code for region='${toText(place.region)}'; omitting city param`
  );
  return "";
}

function resolveSearchText(place: AmapSearchPlaceInput): string {
  const baseKeyword = resolveBaseKeyword(place);
  const hint = toText(place.amap_search_hint);
  return hint ? `${baseKeyword} ${hint}` : baseKeyword;
}

export function buildAmapMobileUrl(place: AmapSearchPlaceInput): string {
  const keyword = resolveSearchText(place);
  const city = resolveCity(place);

  const params = new URLSearchParams();
  params.set("keyword", keyword);
  if (city) params.set("city", city);
  params.set("view", "list");
  params.set("callnative", "1");
  params.set("src", "gaodelink");

  return `https://uri.amap.com/search?${params.toString()}`;
}

export function buildAmapWebUrl(place: AmapSearchPlaceInput): string {
  const query = resolveSearchText(place);
  const city = resolveCity(place);

  const params = new URLSearchParams();
  params.set("query", query);
  if (city) params.set("city", city);
  params.set("src", "gaodelink");

  return `https://ditu.amap.com/search?${params.toString()}`;
}

export function isMobileUserAgent(userAgent: string): boolean {
  return /Android|iPhone|iPad|iPod|Windows Phone|Mobile/i.test(
    toText(userAgent)
  );
}
