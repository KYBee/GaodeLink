export type AmapDevice = "web" | "mobile";

const REGION_CITY_FALLBACK: Record<string, string> = {
  shanghai: "310000",
  beijing: "110000",
  qingdao: "370200",
  yantai: "370600",
  dalian: "210200",
  xian: "610100",
  nanjing: "320100",
  harbin: "230100",
};

export interface AmapSearchPlaceInput {
  region?: string;
  region_code?: string;
  category?: string;
  amap_poiid?: string;
  amap_uri?: string;
  name_ko?: string;
  name_zh?: string;
  amap_search_keyword?: string;
  amap_search_city?: string;
  amap_search_hint?: string;
}

function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function normalizeSearchText(value: string): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/&/g, "＆")
    .replace(/'/g, "’")
    .replace(/\s+/g, " ")
    .trim();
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

  const mappedCity = REGION_CITY_FALLBACK[toText(place.region)] ?? "";
  if (mappedCity) return mappedCity;

  console.warn(
    `[amap] Missing city code for region='${toText(place.region)}'; omitting city param`
  );
  return "";
}

function resolveCategory(place: AmapSearchPlaceInput): string {
  const category = toText(place.category).toLowerCase();
  if (category === "shopping") return "mart";
  return category;
}

function resolveSearchText(place: AmapSearchPlaceInput): string {
  const baseKeyword = resolveBaseKeyword(place);
  const hint = toText(place.amap_search_hint);
  return normalizeSearchText(hint ? `${baseKeyword} ${hint}` : baseKeyword);
}

function setDeviceParams(params: URLSearchParams, device: AmapDevice): void {
  params.set("callnative", device === "mobile" ? "1" : "0");
  params.set("src", "gaodelink");
}

function buildAmapSearchUrl(
  place: AmapSearchPlaceInput,
  device: AmapDevice
): string {
  const keyword = resolveSearchText(place);
  const city = resolveCity(place);

  const params = new URLSearchParams();
  params.set("keyword", keyword);
  if (city) params.set("city", city);
  params.set("view", "list");
  setDeviceParams(params, device);

  return `https://uri.amap.com/search?${params.toString()}`;
}

function buildAmapPoiDetailUrl(poiid: string, device: AmapDevice): string {
  const params = new URLSearchParams();
  params.set("poiid", poiid);
  setDeviceParams(params, device);
  return `https://uri.amap.com/poidetail?${params.toString()}`;
}

function normalizeStoredAmapUri(
  uri: string,
  device: AmapDevice
): string | undefined {
  try {
    const url = new URL(uri);
    const isOfficialUri =
      url.protocol === "https:" &&
      url.hostname === "uri.amap.com" &&
      (url.pathname === "/search" || url.pathname === "/poidetail");
    if (!isOfficialUri) return undefined;

    setDeviceParams(url.searchParams, device);
    if (url.pathname === "/search" && !url.searchParams.has("view")) {
      url.searchParams.set("view", "list");
    }
    return url.toString();
  } catch {
    return undefined;
  }
}

export function buildAmapLink(
  place: AmapSearchPlaceInput,
  device: AmapDevice
): string {
  const category = resolveCategory(place);
  const poiid = toText(place.amap_poiid);

  if (category === "travel" && poiid) {
    return buildAmapPoiDetailUrl(poiid, device);
  }

  if (resolveSearchText(place)) {
    return buildAmapSearchUrl(place, device);
  }

  const storedUri = toText(place.amap_uri);
  const officialStoredUri = normalizeStoredAmapUri(storedUri, device);
  if (officialStoredUri) return officialStoredUri;

  return buildAmapSearchUrl(place, device);
}

export function buildAmapMobileUrl(place: AmapSearchPlaceInput): string {
  return buildAmapLink(place, "mobile");
}

export function buildAmapWebUrl(place: AmapSearchPlaceInput): string {
  return buildAmapLink(place, "web");
}

export function isMobileUserAgent(userAgent: string): boolean {
  return /Android|iPhone|iPad|iPod|Windows Phone|Mobile/i.test(
    toText(userAgent)
  );
}
