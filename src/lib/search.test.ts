import { describe, expect, it } from "vitest";
import { normalizeQuery, searchPath, searchPlaces, suggestPlaces, type SearchItem } from "./search";

function item(partial: Partial<SearchItem> & Pick<SearchItem, "name_ko" | "name_zh">): SearchItem {
  return {
    key: `x/${partial.name_ko}`,
    href: "/x",
    region: "dalian",
    category: "food",
    tags: [],
    context: "대련 · 맛집",
    ...partial,
  };
}

const ITEMS = [
  item({ name_ko: "산청훠궈", name_zh: "三清火锅", short_desc: "여러 육수와 셀프 소스바가 있는 훠궈" }),
  item({ name_ko: "하이디라오 훠궈", name_zh: "海底捞火锅", region: "shanghai", context: "상하이 · 맛집" }),
  item({ name_ko: "와이탄", name_zh: "外滩", category: "travel", region: "shanghai", context: "상하이 · 여행지", tags: ["야경"] }),
  item({ name_ko: "왕포따샤 새우훠궈", name_zh: "王婆大虾火锅", region: "yantai", context: "연태 · 맛집" }),
  item({ name_ko: "라오왕", name_zh: "捞王锅物料理", short_desc: "훠궈를 파는 식당", region: "shanghai", context: "상하이 · 맛집" }),
];

describe("searchPlaces", () => {
  it("returns nothing for an empty or blank query", () => {
    expect(searchPlaces(ITEMS, "")).toEqual([]);
    expect(searchPlaces(ITEMS, "   ")).toEqual([]);
  });

  it("finds a place by its Korean name", () => {
    expect(searchPlaces(ITEMS, "와이탄").map((i) => i.name_zh)).toEqual(["外滩"]);
  });

  it("finds a place by its Hanzi name", () => {
    expect(searchPlaces(ITEMS, "外滩").map((i) => i.name_ko)).toEqual(["와이탄"]);
  });

  it("matches across cities and puts name matches before description-only matches", () => {
    const names = searchPlaces(ITEMS, "훠궈").map((i) => i.name_ko);
    expect(names).toHaveLength(4);
    expect(names.at(-1)).toBe("라오왕");
  });

  it("puts an exact name match first", () => {
    expect(searchPlaces(ITEMS, "산청훠궈")[0].name_zh).toBe("三清火锅");
  });

  it("requires every word of a multi-word query", () => {
    expect(searchPlaces(ITEMS, "상하이 훠궈").map((i) => i.name_ko)).toEqual(["하이디라오 훠궈", "라오왕"]);
  });

  it("ignores spaces the visitor typed inside a name", () => {
    expect(searchPlaces(ITEMS, "산청 훠궈")[0].name_ko).toBe("산청훠궈");
    expect(searchPlaces(ITEMS, "하이디라오훠궈")[0].name_ko).toBe("하이디라오 훠궈");
  });

  it("matches tags and is case-insensitive", () => {
    expect(searchPlaces(ITEMS, "야경").map((i) => i.name_ko)).toEqual(["와이탄"]);
    expect(searchPlaces([item({ name_ko: "MiXue", name_zh: "蜜雪冰城" })], "mixue")).toHaveLength(1);
  });

  it("matches the city and category label", () => {
    expect(searchPlaces(ITEMS, "연태").map((i) => i.name_ko)).toEqual(["왕포따샤 새우훠궈"]);
  });
});

describe("normalizeQuery / searchPath", () => {
  it("collapses whitespace and lowercases", () => {
    expect(normalizeQuery("  Hey  Tea ")).toBe("hey tea");
    expect(normalizeQuery(null)).toBe("");
  });

  it("builds an encoded search URL", () => {
    expect(searchPath("外滩")).toBe(`/search?q=${encodeURIComponent("外滩")}`);
    expect(searchPath("  ")).toBe("/search");
  });
});

describe("English names from the address", () => {
  const withSlug = [
    item({ name_ko: "와이탄(번드)", name_zh: "外滩", href: "/shanghai/place/shanghai-the-bund" }),
    item({ name_ko: "상하이 디즈니랜드", name_zh: "上海迪士尼乐园", href: "/shanghai/place/shanghai-disneyland" }),
  ];

  it("finds a place by the English words in its address", () => {
    expect(searchPlaces(withSlug, "bund").map((place) => place.name_zh)).toEqual(["外滩"]);
    expect(searchPlaces(withSlug, "Disneyland").map((place) => place.name_zh)).toEqual(["上海迪士尼乐园"]);
  });
});

describe("suggestPlaces", () => {
  const places = [
    item({ name_ko: "와이탄(번드)", name_zh: "外滩" }),
    item({ name_ko: "예원", name_zh: "豫园" }),
    item({ name_ko: "하이디라오 훠궈", name_zh: "海底捞火锅" }),
  ];

  it("suggests the place one vowel away from a Korean typo", () => {
    expect(suggestPlaces(places, "와이탠").map((place) => place.name_zh)).toEqual(["外滩"]);
    expect(suggestPlaces(places, "하이디라우").map((place) => place.name_zh)).toEqual(["海底捞火锅"]);
  });

  it("does not guess for English, hanzi, one letter, or far-off words", () => {
    expect(suggestPlaces(places, "bnud")).toEqual([]);
    expect(suggestPlaces(places, "外摊")).toEqual([]);
    expect(suggestPlaces(places, "예")).toEqual([]);
    expect(suggestPlaces(places, "공항")).toEqual([]);
  });
});

describe("search aliases", () => {
  it("finds a place by a hidden alias such as a merged place's old name", () => {
    const items = [item({ name_ko: "샤오양 성지엔", name_zh: "小杨生煎", search_aliases: ["양스 덤플링"] })];
    expect(searchPlaces(items, "양스 덤플링").map((place) => place.name_zh)).toEqual(["小杨生煎"]);
  });
});
