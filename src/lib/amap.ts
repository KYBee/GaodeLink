export function buildAmapPoiDetailUrl(poiid: string): string {
  const safePoiid = encodeURIComponent(poiid.trim());
  return `https://uri.amap.com/poidetail?poiid=${safePoiid}&callnative=1&src=gaodelink`;
}

export function buildAmapSearchUrl(
  keyword: string,
  city: string = "310000"
): string {
  const q = encodeURIComponent(keyword.trim());
  const c = encodeURIComponent(city.trim());
  return `https://uri.amap.com/search?keyword=${q}&city=${c}&view=list&callnative=1&src=gaodelink`;
}
