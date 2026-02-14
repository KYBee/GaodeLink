# Data Model

## places.json
대표지점 단위 (POI ID 필수)

{
  id: string,
  slug: string,
  region: "shanghai|..."
  category: "travel|food|culture|mart",
  name_ko: string,
  name_zh: string,
  tags: string[],
  amap_poiid: string,
  brand_id?: string,
  source_ids: string[],
  status: "draft|published"
}

## brands.json
체인 단위 (더보기 검색용)

{
  id: string,
  name_ko: string,
  name_zh: string,
  amap_search_keyword: string,
  amap_city: "도시코드"
}

## sources.json
{
  id: string,
  type: "youtube|blog|etc",
  title: string,
  url: string
}
