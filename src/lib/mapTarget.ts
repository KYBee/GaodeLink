import { isLikelyChainPlace } from "./chain";
import type { Place } from "./types";

export type MapTargetPlace = Pick<
  Place,
  | "region"
  | "region_code"
  | "name_ko"
  | "name_zh"
  | "tags"
  | "is_chain"
  | "amap_search_keyword"
  | "amap_search_city"
  | "amap_search_hint"
>;

/** 목록 카드, 상세 화면, 내 리스트가 같은 버튼 문구와 같은 검색어를 쓰게 한다. */
export function getMapTarget<T extends MapTargetPlace>(place: T): {
  label: string;
  isChain: boolean;
  place: T;
} {
  const isChain = isLikelyChainPlace(place);
  return {
    label: isChain ? "지도에서 지점 선택" : "지도 열기",
    isChain,
    place: isChain ? { ...place, amap_search_keyword: place.name_zh } : place,
  };
}
