export type RegionId = "shanghai";
export type CategoryId = "travel" | "food" | "culture" | "mart";

export type PlaceStatus = "draft" | "published";

export interface Place {
  id: string;
  slug: string;
  region: RegionId;
  category: CategoryId;
  name_ko: string;
  name_zh: string;
  tags: string[];
  amap_poiid: string;
  brand_id?: string;
  source_ids: string[];
  status: PlaceStatus;
}

export interface Brand {
  id: string;
  name_ko: string;
  name_zh: string;
  amap_search_keyword: string;
  amap_city: "310000";
}

export interface Source {
  id: string;
  type: "youtube" | "blog" | "etc";
  title: string;
  url: string;
  author?: string;
  published_at?: string;
}
