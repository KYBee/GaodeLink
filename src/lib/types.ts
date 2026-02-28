export type RegionId = string;
export type CategoryId = "travel" | "food" | "mart";

export type PlaceStatus = "draft" | "published";

export interface Place {
  id: string;
  slug: string;
  region: RegionId;
  region_code?: string;
  category: CategoryId;
  name_ko: string;
  name_zh: string;
  short_desc?: string;
  long_desc?: string;
  tags: string[];
  amap_poiid: string;
  amap_uri?: string;
  status: PlaceStatus;
  amap_search_keyword?: string;
  amap_search_city?: string;
  amap_search_hint?: string;
  is_chain?: boolean;
  brand_id?: string;
  source_ids?: string[];
}

export interface Brand {
  id: string;
  name_ko: string;
  name_zh: string;
  amap_search_keyword: string;
  amap_city: string;
}

export interface Source {
  id: string;
  type: "youtube" | "blog" | "etc";
  title: string;
  url: string;
  author?: string;
  published_at?: string;
}
