export type CategoryId = "travel" | "food" | "mart";

export type PlaceStatus = "draft" | "published";

export interface Place {
  id: string;
  slug: string;
  region: "shanghai";
  category: CategoryId;
  name_ko: string;
  name_zh: string;
  tags: string[];
  amap_poiid: string;
  status: PlaceStatus;
  amap_search_keyword?: string;
  amap_search_city?: string;
}
