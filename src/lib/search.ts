// 전체 도시 검색. 홈·검색 화면·머리말 검색창이 같은 규칙을 쓴다.
// 화면(클라이언트)에서도 돌기 때문에 data.ts(서버 전용)를 가져오지 않는다.

export interface SearchItem {
  key: string;
  href: string;
  region: string;
  region_code?: string;
  category: string;
  name_ko: string;
  name_zh: string;
  short_desc?: string;
  tags: string[];
  is_chain?: boolean;
  amap_search_keyword?: string;
  amap_search_city?: string;
  amap_search_hint?: string;
  /** 예: "대련 · 맛집" */
  context: string;
}

export const SEARCH_PARAM = "q";

export function normalizeQuery(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

function haystack(item: SearchItem): string {
  return [item.name_ko, item.name_zh, item.short_desc ?? "", item.tags.join(" "), item.context]
    .join(" ")
    .toLowerCase();
}

function compact(value: string): string {
  return value.replace(/\s+/g, "");
}

/**
 * 검색어를 띄어쓰기로 나눠 모든 조각이 들어 있는 장소를 고른다.
 * 이름이 맞는 장소를 설명·태그만 맞는 장소보다 앞에 둔다. 같은 점수면 원래 순서를 지킨다.
 */
export function searchPlaces<T extends SearchItem>(items: T[], rawQuery: string): T[] {
  const query = normalizeQuery(rawQuery);
  if (!query) return [];
  const terms = query.split(" ");
  const scored: Array<{ item: T; score: number; index: number }> = [];
  items.forEach((item, index) => {
    const pool = haystack(item);
    const poolCompact = compact(pool);
    const hit = terms.every((term) => pool.includes(term) || poolCompact.includes(term));
    if (!hit) return;
    const names = `${item.name_ko} ${item.name_zh}`.toLowerCase();
    const namesCompact = compact(names);
    const whole = compact(query);
    let score = 0;
    if (compact(item.name_ko.toLowerCase()) === whole || item.name_zh.toLowerCase() === whole) score = 3;
    else if (namesCompact.includes(whole)) score = 2;
    else if (terms.some((term) => names.includes(term))) score = 1;
    scored.push({ item, score, index });
  });
  return scored
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((entry) => entry.item);
}

export function searchPath(query: string): string {
  const trimmed = query.trim();
  return trimmed ? `/search?${SEARCH_PARAM}=${encodeURIComponent(trimmed)}` : "/search";
}
