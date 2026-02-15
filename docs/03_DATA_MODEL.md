# Data Model

## places.json
대표지점 단위 (POI ID 필수)

{
  id: string,
  slug: string,
  region: "shanghai",
  category: "travel|food|mart",
  name_ko: string,
  name_zh: string,
  tags: string[],
  amap_poiid: string,
  status: "draft|published",
  amap_search_keyword?: string,
  amap_search_city?: string
}

## brands.json
현재 단계에서는 빈 배열([])로 유지 가능
