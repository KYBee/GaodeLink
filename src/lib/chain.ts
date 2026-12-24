import type { Place } from "./types";

const CHAIN_KEYWORDS = [
  "miniso",
  "名创优品",
  "喜家德",
  "喜茶",
  "蜜雪冰城",
  "霸王茶姬",
  "瑞幸咖啡",
  "luckin",
  "luckin coffee",
] as const;

function toText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function containsChainKeyword(value: string): boolean {
  if (!value) return false;
  const normalized = value.toLowerCase();
  return CHAIN_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

type ChainCheckPlaceInput = Pick<
  Place,
  "is_chain" | "tags" | "name_ko" | "name_zh" | "amap_search_keyword"
>;

export function isLikelyChainPlace(place: ChainCheckPlaceInput): boolean {
  // 데이터에 적은 값이 먼저다. 체인 브랜드라도 한 지점을 가리키는 카드는 is_chain: false 로 둔다.
  if (place.is_chain === true) return true;
  if (place.is_chain === false) return false;

  if (place.tags.some((tag) => toText(tag) === "체인")) {
    return true;
  }

  const pool = [
    toText(place.name_ko),
    toText(place.name_zh),
    toText(place.amap_search_keyword),
  ];

  return pool.some(containsChainKeyword);
}

