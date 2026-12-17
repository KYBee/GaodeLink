import { REGION_LABELS } from "./constants";

// 블로그 화면에서 쓰는 표시용 함수. 파일을 읽지 않아서 브라우저 쪽 컴포넌트에서도 쓴다.

/** 목록 위 분류 알약. 글의 type 값을 이 셋 중 하나로 묶는다. */
export const BLOG_FILTERS = [
  { id: "visited", label: "가 본 곳" },
  { id: "practical", label: "준비·실용" },
  { id: "bundle", label: "묶음" },
] as const;

export type BlogFilterId = (typeof BLOG_FILTERS)[number]["id"];

export function blogFilterOf(type?: string): BlogFilterId | undefined {
  if (!type) return undefined;
  if (type.includes("묶음")) return "bundle";
  if (type.includes("가 본")) return "visited";
  if (/준비|실용/.test(type)) return "practical";
  return undefined;
}

// 장소 데이터는 없지만 글이 있는 도시
const EXTRA_CITY_LABELS: Record<string, string> = { jinan: "지난" };

/** 글 위 작은 줄: "대련 · 가 본 곳 후기". 도시가 없으면 유형만. */
export function blogLabel(post: { city?: string; type?: string }): string {
  const city = post.city ? REGION_LABELS[post.city] ?? EXTRA_CITY_LABELS[post.city] ?? "" : "";
  return [city, post.type].filter(Boolean).join(" · ");
}

/** "2026-12-13" → "2026년 12월 13일", "2025-06" → "2025년 6월" */
export function formatBlogDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m) return date;
  return d ? `${y}년 ${m}월 ${d}일` : `${y}년 ${m}월`;
}
