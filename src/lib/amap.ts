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
  | { kind: "android-app"; url: string; fallbackUrl: string };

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

export function buildAndroidAppIntentUrl(keyword: string, fallbackUrl: string): string {
  const query = new URLSearchParams({
    sourceApplication: "gaodelink",
    keywords: keyword,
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
  if (!isAndroidUserAgent(userAgent)) {
    const device: AmapDevice = isMobileUserAgent(userAgent) ? "mobile" : "web";
    return { kind: "web", url: buildAmapLink(place, device) };
  }
  const keyword = resolveAmapKeyword(place);
  const fallbackUrl = buildAmapAppHelpUrl(origin, keyword);
  // 검색어에 도시 이름을 붙이면 앱이 결과를 찾지 못한다(실기기 확인: "大连 喜鼎" → 결과 없음).
  // 앱은 현재 위치 주변에서 찾으므로 현지에서는 이름만으로 충분하다.
  return {
    kind: "android-app",
    url: buildAndroidAppIntentUrl(keyword, fallbackUrl),
    fallbackUrl,
  };
}
