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
  {
    id: "beijing",
    label_ko: "베이징",
    label_zh: "北京",
    tagline: "황성 유적과 클래식 명소",
  },
  {
    id: "qingdao",
    label_ko: "칭다오",
    label_zh: "青岛",
    tagline: "해안 산책과 맥주 도시 감성",
  },
  {
    id: "harbin",
    label_ko: "하얼빈",
    label_zh: "哈尔滨",
    tagline: "빙설 축제와 러시아풍 거리",
  },
  {
    id: "xian",
    label_ko: "시안",
    label_zh: "西安",
    tagline: "고도 유적과 야시장 미식",
  },
  {
    id: "dalian",
    label_ko: "다롄",
    label_zh: "大连",
    tagline: "해안 뷰와 도심 산책",
  },
  {
    id: "yantai",
    label_ko: "옌타이",
    label_zh: "烟台",
    tagline: "해변 풍경과 로컬 해산물",
  },
  {
    id: "nanjing",
    label_ko: "난징",
    label_zh: "南京",
    tagline: "역사 명소와 강남 감성",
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
    label_ko: "여행지",
    label_zh: "旅行",
    blurb: "랜드마크, 뷰포인트",
  },
  {
    id: "food",
    label_ko: "식당",
    label_zh: "美食",
    blurb: "맛집, 스페셜티",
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
    travel: "여행지",
    food: "식당",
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
    beijing: "베이징",
    qingdao: "칭다오",
    harbin: "하얼빈",
    xian: "시안",
    dalian: "다롄",
    yantai: "옌타이",
    nanjing: "난징",
  }
);
