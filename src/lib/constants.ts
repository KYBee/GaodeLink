import type { CategoryId, RegionId } from "./types";

export const REGION = "shanghai" as const;

export const REGIONS: Array<{
  id: RegionId;
  label_ko: string;
  label_zh: string;
  tagline: string;
}> = [
  {
    id: "shanghai",
    label_ko: "상하이",
    label_zh: "上海",
    tagline: "도심 랜드마크와 로컬 미식",
  },
];

export const CATEGORIES: Array<{
  id: CategoryId;
  label_ko: string;
  label_zh: string;
  blurb: string;
}> = [
  {
    id: "travel",
    label_ko: "여행",
    label_zh: "旅行",
    blurb: "랜드마크, 뷰포인트",
  },
  {
    id: "food",
    label_ko: "음식",
    label_zh: "美食",
    blurb: "맛집, 스페셜티",
  },
  {
    id: "culture",
    label_ko: "문화",
    label_zh: "文化",
    blurb: "공연, 전시, 산책",
  },
  {
    id: "mart",
    label_ko: "마트",
    label_zh: "超市",
    blurb: "장보기, 생활",
  },
];

export const CATEGORY_LABELS = CATEGORIES.reduce<Record<CategoryId, string>>(
  (acc, cur) => {
    acc[cur.id] = cur.label_ko;
    return acc;
  },
  {
    travel: "여행",
    food: "음식",
    culture: "문화",
    mart: "마트",
  }
);

export const REGION_LABELS = REGIONS.reduce<Record<RegionId, string>>(
  (acc, cur) => {
    acc[cur.id] = cur.label_ko;
    return acc;
  },
  {
    shanghai: "상하이",
  }
);
