export type AmapDevice = "web" | "mobile";

const REGION_CITY_FALLBACK: Record<string, string> = {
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

function resolveCity(
  place: AmapSearchPlaceInput,
  options: { warnOnMissing?: boolean } = {}
): string {
  const { warnOnMissing = true } = options;
  const regionCode = toText(place.region_code);
  if (regionCode) return regionCode;

  const explicitCity = toText(place.amap_search_city);
  if (explicitCity) return explicitCity;

  const mappedCity = REGION_CITY_FALLBACK[toText(place.region)] ?? "";
  if (mappedCity) return mappedCity;

  if (warnOnMissing) {
    console.warn(
      `[amap] Missing city code for region='${toText(place.region)}'; omitting city param`
    );
  }
  return "";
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

function normalizeStoredAmapUri(
  place: AmapSearchPlaceInput,
  uri: string,
  device: AmapDevice
): string | undefined {
  try {
    const url = new URL(uri);
    const isOfficialUri =
      url.protocol === "https:" &&
      url.hostname === "uri.amap.com" &&
      url.pathname === "/search";
    if (!isOfficialUri) return undefined;

    const storedKeyword = normalizeSearchText(
      toText(url.searchParams.get("keyword"))
    );
    if (!storedKeyword) return undefined;

    const storedCity = toText(url.searchParams.get("city"));
    const city = resolveCity(place, { warnOnMissing: !storedCity });
    url.searchParams.set("keyword", storedKeyword);
    if (city) {
      url.searchParams.set("city", city);
    } else if (storedCity) {
      url.searchParams.set("city", storedCity);
    }
    setDeviceParams(url.searchParams, device);
    if (!url.searchParams.has("view")) {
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
  if (resolveSearchText(place)) {
    return buildAmapSearchUrl(place, device);
  }

  const storedUri = toText(place.amap_uri);
  const officialStoredUri = normalizeStoredAmapUri(place, storedUri, device);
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

// ── 폰에서 앱 바로 열기 ─────────────────────────────────────────────
// 고덕지도 모바일 웹(m.amap.com)은 검색 결과를 보여 주지 않고 앱으로 보낸다(2026-12 확인).
// 안드로이드에서는 uri.amap.com 링크가 앱을 띄우지 못해서 앱 주소(androidamap://poi)를 직접 연다.

export const AMAP_ANDROID_PACKAGE = "com.autonavi.minimap";
export const AMAP_APP_HELP_PATH = "/amap-app";
export const AMAP_IOS_APP_STORE_URL = "https://apps.apple.com/app/id461703208";

export type AmapOpenTarget =
  | { kind: "web"; url: string }
  | { kind: "android-app"; url: string; fallbackUrl: string }
  | { kind: "ios-app"; url: string; fallbackUrl: string };

export function isIosUserAgent(userAgent: string): boolean {
  return /iPhone|iPad|iPod/i.test(toText(userAgent));
}

/** 아이폰용 앱 주소. 고덕지도 iOS 문서 기준으로 검색어는 name 에 넣는다(실기기 확인 전). */
export function buildIosAppUrl(keyword: string, bounds?: AmapBounds): string {
  const query = new URLSearchParams({
    sourceApplication: "gaodelink",
    name: keyword,
    ...(bounds
      ? {
          lat1: String(bounds.lat1),
          lon1: String(bounds.lon1),
          lat2: String(bounds.lat2),
          lon2: String(bounds.lon2),
        }
      : {}),
    dev: "0",
  });
  return `iosamap://poi?${query.toString()}`;
}

export function isAndroidUserAgent(userAgent: string): boolean {
  return /Android/i.test(toText(userAgent));
}

/** 링크에 실제로 들어가는 검색어. 웹 링크와 같은 규칙(체인점, 저장된 검색어)을 그대로 쓴다. */
export function resolveAmapKeyword(place: AmapSearchPlaceInput): string {
  try {
    return toText(new URL(buildAmapLink(place, "mobile")).searchParams.get("keyword"));
  } catch {
    return toText(place.name_zh);
  }
}

export function buildAmapAppHelpUrl(origin: string, keyword: string): string {
  const url = new URL(AMAP_APP_HELP_PATH, origin);
  if (keyword) url.searchParams.set("zh", keyword);
  return url.toString();
}

/** 지도 범위: 왼쪽 위(lat1, lon1)와 오른쪽 아래(lat2, lon2). */
export interface AmapBounds {
  lat1: number;
  lon1: number;
  lat2: number;
  lon2: number;
}

// 앱 주소에는 도시 코드를 넣을 자리가 없어서, 도시(시 전체) 범위로 검색을 묶는다.
// 실기기 확인(2026-12-12): 범위 없이 "喜茶"는 베이징 지점이, 대련 범위를 주면 대련 지점이 나온다.
// 검색어에 도시 이름을 띄어 붙이면("上海 豫园") 엉뚱한 결과가 나오므로 쓰지 않는다.
export const AMAP_REGION_BOUNDS: Record<string, AmapBounds> = {
  shanghai: { lat1: 31.88, lon1: 120.85, lat2: 30.67, lon2: 122.2 },
  beijing: { lat1: 41.06, lon1: 115.42, lat2: 39.44, lon2: 117.51 },
  qingdao: { lat1: 37.15, lon1: 119.5, lat2: 35.58, lon2: 121.0 },
  harbin: { lat1: 46.2, lon1: 126.0, lat2: 45.2, lon2: 127.4 },
  xian: { lat1: 34.75, lon1: 107.67, lat2: 33.7, lon2: 109.82 },
  dalian: { lat1: 40.2, lon1: 120.97, lat2: 38.72, lon2: 123.52 },
  yantai: { lat1: 38.4, lon1: 119.57, lat2: 36.27, lon2: 121.95 },
  nanjing: { lat1: 32.62, lon1: 118.37, lat2: 31.23, lon2: 119.23 },
  chongqing: { lat1: 32.21, lon1: 105.29, lat2: 28.16, lon2: 110.2 },
  zhangjiajie: { lat1: 29.81, lon1: 109.68, lat2: 28.87, lon2: 111.33 },
  chengdu: { lat1: 31.44, lon1: 102.99, lat2: 30.08, lon2: 104.9 },
  shenzhen: { lat1: 22.87, lon1: 113.75, lat2: 22.44, lon2: 114.63 },
  guangzhou: { lat1: 23.94, lon1: 112.95, lat2: 22.56, lon2: 114.06 },
  yanji: { lat1: 44.51, lon1: 127.45, lat2: 41.6, lon2: 131.31 },
  jinan: { lat1: 37.6, lon1: 116.2, lat2: 36.0, lon2: 117.97 },
};

export function buildAndroidAppIntentUrl(
  keyword: string,
  fallbackUrl: string,
  bounds?: AmapBounds
): string {
  const query = new URLSearchParams({
    sourceApplication: "gaodelink",
    keywords: keyword,
    ...(bounds
      ? {
          lat1: String(bounds.lat1),
          lon1: String(bounds.lon1),
          lat2: String(bounds.lat2),
          lon2: String(bounds.lon2),
        }
      : {}),
    dev: "0",
  });
  return [
    `intent://poi?${query.toString()}#Intent`,
    "scheme=androidamap",
    `package=${AMAP_ANDROID_PACKAGE}`,
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)}`,
    "end",
  ].join(";");
}

export function buildAmapOpenTarget(
  place: AmapSearchPlaceInput,
  userAgent: string,
  origin: string
): AmapOpenTarget {
  const isIos = isIosUserAgent(userAgent);
  if (!isAndroidUserAgent(userAgent) && !isIos) {
    const device: AmapDevice = isMobileUserAgent(userAgent) ? "mobile" : "web";
    return { kind: "web", url: buildAmapLink(place, device) };
  }
  const keyword = resolveAmapKeyword(place);
  const fallbackUrl = buildAmapAppHelpUrl(origin, keyword);
  const bounds = AMAP_REGION_BOUNDS[toText(place.region)];
  if (isIos) {
    return { kind: "ios-app", url: buildIosAppUrl(keyword, bounds), fallbackUrl };
  }
  return {
    kind: "android-app",
    url: buildAndroidAppIntentUrl(keyword, fallbackUrl, bounds),
    fallbackUrl,
  };
}
