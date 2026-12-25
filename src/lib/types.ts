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
  /** 따종디엔핑 가게 주소. null = 디엔핑에 없음 확인, 생략 = 아직 안 찾아봄 */
  dianping_url?: string | null;
  /**
   * 중국어 주소. 택시 기사에게 보여 주고 고덕지도에 붙여 넣을 수 있게 출처에 적힌 그대로 적는다.
   * 출처 3곳 이상이 같은 값일 때만 넣는다(docs/research/2026-12-24-place-addresses.md). 체인 대표 카드는 비운다.
   */
  address_zh?: string;
  is_chain?: boolean;
  /** 화면에는 안 보이고 검색에만 쓰는 다른 이름. 합친 장소의 예전 이름, 한국에서 갈리는 표기(허마셴성·하마선생) 등 */
  search_aliases?: string[];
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
