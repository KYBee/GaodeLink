export type RegionId = "shanghai" | "beijing" | "qingdao" | "harbin";
export type CategoryId = "travel" | "food" | "mart";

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
  status: PlaceStatus;
  amap_search_keyword?: string;
  amap_search_city?: string;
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
