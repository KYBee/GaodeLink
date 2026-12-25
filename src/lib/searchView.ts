import { SEARCH_PARAM, normalizeQuery, searchPlaces, suggestPlaces, type SearchItem } from "./search";

// 검색 화면이 그릴 결과. 너무 많으면 앞쪽만 그린다.
export const MAX_SHOWN_RESULTS = 60;

export interface SearchView<T> {
  query: string;
  total: number;
  shown: T[];
  truncated: boolean;
  /** 결과가 없을 때만: 이름이 비슷한 장소(오타 대비) */
  suggestions: T[];
}

export function buildSearchView<T extends SearchItem>(
  items: T[],
  rawQuery: string,
  limit = MAX_SHOWN_RESULTS
): SearchView<T> {
  const query = rawQuery.trim();
  if (!normalizeQuery(query)) return { query: "", total: 0, shown: [], truncated: false, suggestions: [] };
  const matches = searchPlaces(items, query);
  return {
    query,
    total: matches.length,
    shown: matches.slice(0, limit),
    truncated: matches.length > limit,
    suggestions: matches.length === 0 ? suggestPlaces(items, query) : [],
  };
}

/** 주소의 ?q= 값. 없으면 빈 문자열 */
export function readSearchQuery(search: string): string {
  return new URLSearchParams(search).get(SEARCH_PARAM) ?? "";
}

/** 도시별 장소 수 */
export function countByRegion(places: Array<{ region: string }>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const place of places) counts[place.region] = (counts[place.region] ?? 0) + 1;
  return counts;
}
