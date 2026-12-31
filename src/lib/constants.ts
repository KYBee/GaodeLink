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
    label_ko: "대련",
    label_zh: "大连",
    tagline: "해안 뷰와 도심 산책",
  },
  {
    id: "yantai",
    label_ko: "연태",
    label_zh: "烟台",
    tagline: "해변 풍경과 로컬 해산물",
  },
  {
    id: "nanjing",
    label_ko: "난징",
    label_zh: "南京",
    tagline: "역사 명소와 강남 감성",
  },
  {
    id: "chongqing",
    label_ko: "충칭",
    label_zh: "重庆",
    tagline: "강변 야경과 훠궈의 산성",
  },
  {
    id: "zhangjiajie",
    label_ko: "장가계",
    label_zh: "张家界",
    tagline: "기암 봉우리와 협곡 절경",
  },
  {
    id: "chengdu",
    label_ko: "청두",
    label_zh: "成都",
    tagline: "판다와 쓰촨 요리",
  },
  {
    id: "shenzhen",
    label_ko: "선전",
    label_zh: "深圳",
    tagline: "테마파크와 전자상가",
  },
  {
    id: "guangzhou",
    label_ko: "광저우",
    label_zh: "广州",
    tagline: "딤섬과 주강 야경",
  },
  {
    id: "yanji",
    label_ko: "연길",
    label_zh: "延吉",
    tagline: "조선족 문화와 백두산 길목",
  },
  {
    id: "jinan",
    label_ko: "지난",
    label_zh: "济南",
    tagline: "샘의 도시와 산둥요리",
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
    label_ko: "맛집",
    label_zh: "美食",
    blurb: "맛집, 스페셜티",
  },
  {
    id: "mart",
    label_ko: "마트·쇼핑",
    label_zh: "超市",
    blurb: "장 보기와 기념품",
  },
];

export const CATEGORY_LABELS = CATEGORIES.reduce<Record<CategoryId, string>>(
  (acc, cur) => {
    acc[cur.id] = cur.label_ko;
    return acc;
  },
  {
    travel: "여행지",
    food: "맛집",
    mart: "마트·쇼핑",
  }
);

/** 화면에는 안 보이고 검색에만 쓰는 도시의 다른 이름(한자를 우리 음으로 읽은 이름). 검색하면 그 도시 장소가 나온다. */
export const REGION_SEARCH_ALIASES: Readonly<Record<RegionId, string[]>> = {
  chongqing: ["중경"],
  chengdu: ["성도"],
  shenzhen: ["심천"],
  jinan: ["제남"],
};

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
    dalian: "대련",
    yantai: "연태",
    nanjing: "난징",
    chongqing: "충칭",
    zhangjiajie: "장가계",
    chengdu: "청두",
    shenzhen: "선전",
    guangzhou: "광저우",
    yanji: "연길",
    jinan: "지난",
  }
);
