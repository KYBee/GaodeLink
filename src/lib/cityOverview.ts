// 도시 화면·목록 탭·묶음 페이지에서 쓰는 작은 계산들. 서버/클라이언트 어디서나 쓸 수 있다.

import { CATEGORIES, REGIONS } from "./constants";
import type { CategoryId } from "./types";

export interface RegionInfo {
  id: string;
  label_ko: string;
  label_zh: string;
  tagline: string;
}

/** 알려진 도시면 constants 값을, 아니면 id로 만든 기본값을 돌려준다. */
export function resolveRegion(id: string): RegionInfo {
  return (
    REGIONS.find((item) => item.id === id) ?? {
      id,
      label_ko: id,
      label_zh: id.toUpperCase(),
      tagline: "카테고리에서 대표 지점을 확인하세요",
    }
  );
}

type CategoryPlace = { category: CategoryId | string; name_ko: string };

/** 분류별 장소 수. 없는 분류는 0. */
export function countByCategory(places: CategoryPlace[]): Record<CategoryId, number> {
  const counts = { travel: 0, food: 0, mart: 0 } as Record<CategoryId, number>;
  for (const place of places) {
    if (place.category in counts) counts[place.category as CategoryId] += 1;
  }
  return counts;
}

export interface CategoryTab {
  id: CategoryId;
  label: string;
  count: number;
}

/** 목록 위 탭. 장소가 없는 분류는 빼고 CATEGORIES 순서를 지킨다. */
export function categoryTabs(
  counts: Partial<Record<CategoryId, number>>,
  categories = CATEGORIES
): CategoryTab[] {
  return categories
    .map((category) => ({ id: category.id, label: category.label_ko, count: counts[category.id] ?? 0 }))
    .filter((tab) => tab.count > 0);
}

export interface CategoryCardInfo extends CategoryTab {
  /** 카드 아래 작은 글씨: 대표 장소 이름 몇 개, 또는 분류 설명 */
  subtitle: string;
}

/** 이름 대신 설명을 보여 줄 분류 (마트는 지점 이름이 비슷해서 설명이 낫다) */
const BLURB_CATEGORIES: CategoryId[] = ["mart"];

/** 도시 화면의 분류 카드. 앞쪽 장소 이름 sampleSize개를 쉼표로 잇는다. */
export function categoryCards(
  places: CategoryPlace[],
  sampleSize = 3,
  categories = CATEGORIES
): CategoryCardInfo[] {
  const counts = countByCategory(places);
  return categoryTabs(counts, categories).map((tab) => {
    const blurb = categories.find((item) => item.id === tab.id)?.blurb ?? "";
    const names = Array.from(
      new Set(places.filter((place) => place.category === tab.id).map((place) => place.name_ko))
    ).slice(0, sampleSize);
    const subtitle = BLURB_CATEGORIES.includes(tab.id) || names.length === 0 ? blurb : names.join(", ");
    return { ...tab, subtitle };
  });
}

/** 1 → "01" */
export function rankLabel(index: number): string {
  return String(index + 1).padStart(2, "0");
}

/** 내 리스트에 아직 없는 키만 (순서 유지) */
export function missingKeys(saved: string[], wanted: string[]): string[] {
  const have = new Set(saved);
  return wanted.filter((key) => !have.has(key));
}
