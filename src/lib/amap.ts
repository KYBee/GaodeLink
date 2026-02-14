export function buildAmapPoiDetailUrl(poiid: string): string {
  const safePoiid = encodeURIComponent(poiid.trim());
  return `https://uri.amap.com/poidetail?poiid=${safePoiid}&callnative=1&src=gaodelink`;
}

export function buildAmapSearchUrl(params: {
  keyword: string;
  city?: string;
  view?: "list" | "map";
}): string {
  const keyword = encodeURIComponent(params.keyword.trim());
  const city = params.city ?? "310000";
  const view = params.view ?? "list";
  return `https://uri.amap.com/search?keyword=${keyword}&city=${city}&view=${view}&callnative=1&src=gaodelink`;
}
