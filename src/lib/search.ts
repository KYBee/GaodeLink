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
  /** 화면에 안 보이는 검색용 이름 */
  search_aliases?: string[];
  /** 예: "대련 · 맛집" */
  context: string;
}

export const SEARCH_PARAM = "q";

export function normalizeQuery(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim().toLowerCase();
}

/** 주소 끝의 영문 이름(shanghai-the-bund → "shanghai the bund"). 구글맵·호텔 사이트에서 본 영어 이름으로도 찾게 한다. */
function slugWords(href: string): string {
  const last = href.split("/").filter(Boolean).pop() ?? "";
  return /^[a-z0-9-]+$/i.test(last) ? last.replace(/-/g, " ") : "";
}

function haystack(item: SearchItem): string {
  return [item.name_ko, item.name_zh, item.short_desc ?? "", item.tags.join(" "), (item.search_aliases ?? []).join(" "), item.context, slugWords(item.href)]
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

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;

/** 한글 음절을 초성·중성·종성 번호로 푼다. 와이탠 ↔ 와이탄처럼 모음 하나 틀린 것을 한 글자 차이로 센다. */
function toJamo(text: string): number[] {
  const out: number[] = [];
  for (const char of text) {
    const code = char.charCodeAt(0);
    if (code >= HANGUL_START && code <= HANGUL_END) {
      const offset = code - HANGUL_START;
      out.push(1000 + Math.floor(offset / 588), 2000 + Math.floor((offset % 588) / 28));
      if (offset % 28) out.push(3000 + (offset % 28));
    } else {
      out.push(code);
    }
  }
  return out;
}

function editDistance(a: number[], b: number[], max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      rowMin = Math.min(rowMin, current[j]);
    }
    if (rowMin > max) return max + 1;
    previous = current;
  }
  return previous[b.length];
}

/** 한글 이름을 비교할 조각으로 나눈다. "와이탄(번드)" → ["와이탄(번드)", "와이탄", "번드"] */
function nameParts(nameKo: string): string[] {
  const whole = compact(nameKo.toLowerCase());
  const parts = nameKo
    .toLowerCase()
    .split(/[\s()·,/]+/)
    .filter((part) => part.length >= 2);
  return [whole, ...parts];
}

/**
 * 검색 결과가 없을 때 이름이 비슷한 장소를 고른다(한글 오타용). 자모 기준으로 1~2글자만 다른 이름.
 * 한글이 없는 검색어(영어·한자)는 오타를 가늠하기 어려워 고르지 않는다.
 */
export function suggestPlaces<T extends SearchItem>(items: T[], rawQuery: string, limit = 3): T[] {
  const query = compact(normalizeQuery(rawQuery));
  if (!/[가-힣]/.test(query) || Array.from(query).length < 2) return [];
  const target = toJamo(query);
  const max = target.length <= 9 ? 1 : 2;
  const scored: Array<{ item: T; distance: number; index: number }> = [];
  items.forEach((item, index) => {
    let best = max + 1;
    for (const part of nameParts(item.name_ko)) {
      best = Math.min(best, editDistance(target, toJamo(part), max));
      if (best === 0) break;
    }
    if (best <= max) scored.push({ item, distance: best, index });
  });
  return scored
    .sort((a, b) => a.distance - b.distance || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function searchPath(query: string): string {
  const trimmed = query.trim();
  return trimmed ? `/search?${SEARCH_PARAM}=${encodeURIComponent(trimmed)}` : "/search";
}
