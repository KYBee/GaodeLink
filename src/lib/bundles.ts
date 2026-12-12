// 묶음: 인스타 카드뉴스나 블로그 글에서 소개한 장소 몇 곳을 한 페이지로 모은 것.
// 데이터는 data/bundles.json 한 파일. 장소는 "region/slug" 키로 가리킨다.

import { isPlaceKey } from "./mylist";

export interface Bundle {
  id: string;
  region: string;
  title: string;
  /** 제목 위 작은 글씨. 예: "대련 맛집" */
  eyebrow?: string;
  /** 제목 아래 한 줄 설명 */
  intro?: string;
  places: string[];
}

const ID_PATTERN = /^[a-z0-9-]+$/;

export function bundlePath(bundle: Pick<Bundle, "region" | "id">): string {
  return `/${bundle.region}/bundle/${bundle.id}`;
}

/** 형식이 틀린 묶음은 버리고, 없는 장소 키는 지운다. 장소가 하나도 안 남으면 묶음도 버린다. */
export function parseBundles(raw: unknown, knownKeys: Set<string>): Bundle[] {
  if (!Array.isArray(raw)) return [];
  const seenIds = new Set<string>();
  const result: Bundle[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const value = entry as Record<string, unknown>;
    const id = typeof value.id === "string" ? value.id : "";
    const region = typeof value.region === "string" ? value.region : "";
    const title = typeof value.title === "string" ? value.title.trim() : "";
    if (!ID_PATTERN.test(id) || !ID_PATTERN.test(region) || !title) continue;
    const key = `${region}/${id}`;
    if (seenIds.has(key)) continue;
    const places = Array.isArray(value.places)
      ? Array.from(new Set(value.places.filter((p): p is string => isPlaceKey(p) && knownKeys.has(p))))
      : [];
    if (places.length === 0) continue;
    seenIds.add(key);
    result.push({
      id,
      region,
      title,
      eyebrow: typeof value.eyebrow === "string" ? value.eyebrow : undefined,
      intro: typeof value.intro === "string" ? value.intro : undefined,
      places,
    });
  }
  return result;
}

/** 묶음 카드 아래 "여행지 4 · 맛집 2" 같은 요약 */
export function bundleCategorySummary(
  categories: string[],
  labels: Record<string, string>,
  order: string[] = ["travel", "food", "mart"]
): string {
  const counts = new Map<string, number>();
  for (const category of categories) counts.set(category, (counts.get(category) ?? 0) + 1);
  return order
    .filter((id) => counts.has(id))
    .map((id) => `${labels[id] ?? id} ${counts.get(id)}`)
    .join(" · ");
}
