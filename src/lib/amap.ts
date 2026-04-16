export function buildAmapPoiDetailUrl(poiid: string): string {
  const safePoiid = encodeURIComponent(poiid.trim());
  return `https://uri.amap.com/poidetail?poiid=${safePoiid}&callnative=1&src=gaodelink`;
}

type SearchParams = { keyword: string; city?: string };
type ResolveAmapPlaceUrlParams = {
  poiid?: string;
  amapUri?: string;
  searchKeyword?: string;
  searchCity?: string;
  fallbackKeyword?: string;
};

export function buildAmapSearchUrl(
  keywordOrParams: string | SearchParams,
  city: string = "310000"
): string {
  const keyword =
    typeof keywordOrParams === "string"
      ? keywordOrParams
      : keywordOrParams.keyword;
  const resolvedCity =
    typeof keywordOrParams === "string"
      ? city
      : keywordOrParams.city ?? city;
  const normalizedCity = resolvedCity.trim() || "310000";
  const q = encodeURIComponent(keyword.trim());
  const c = encodeURIComponent(normalizedCity);
  return `https://uri.amap.com/search?keyword=${q}&city=${c}&view=list&callnative=1&src=gaodelink`;
}

export function resolveAmapPlaceUrl({
  poiid,
  amapUri,
  searchKeyword,
  searchCity,
  fallbackKeyword,
}: ResolveAmapPlaceUrlParams): string {
  const normalizedPoiid = poiid?.trim() ?? "";
  const normalizedKeyword = searchKeyword?.trim() || fallbackKeyword?.trim() || "";
  const normalizedAmapUri = amapUri?.trim() ?? "";

  if (normalizedPoiid) {
    return buildAmapPoiDetailUrl(normalizedPoiid);
  }

  if (normalizedKeyword) {
    return buildAmapSearchUrl({
      keyword: normalizedKeyword,
      city: searchCity,
    });
  }

  return normalizedAmapUri;
}
