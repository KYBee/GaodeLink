import { describe, expect, it } from "vitest";
import type { SearchItem } from "./search";
import { MAX_SHOWN_RESULTS, buildSearchView, countByRegion, readSearchQuery } from "./searchView";

function item(name_ko: string, name_zh: string, region = "shanghai", extra: Partial<SearchItem> = {}): SearchItem {
  return {
    key: `${region}/${name_ko}`,
    href: `/${region}/place/${name_ko}`,
    region,
    category: "food",
    name_ko,
    name_zh,
    tags: [],
    context: `${region} · 맛집`,
    ...extra,
  };
}

describe("buildSearchView", () => {
  const items = [
    item("와이탄", "外滩"),
    item("산청훠궈", "三清火锅", "dalian", { tags: ["훠궈"] }),
    item("하이디라오 훠궈", "海底捞火锅", "shanghai"),
  ];

  it("returns nothing for a blank query", () => {
    expect(buildSearchView(items, "   ")).toEqual({ query: "", total: 0, shown: [], truncated: false, suggestions: [] });
  });

  it("offers close names only when nothing matched", () => {
    expect(buildSearchView(items, "와이탠").suggestions.map((i) => i.name_zh)).toEqual(["外滩"]);
    expect(buildSearchView(items, "와이탄").suggestions).toEqual([]);
  });

  it("finds by Korean and by Hanzi", () => {
    expect(buildSearchView(items, "와이탄").shown.map((i) => i.name_zh)).toEqual(["外滩"]);
    expect(buildSearchView(items, "外滩").shown.map((i) => i.name_ko)).toEqual(["와이탄"]);
  });

  it("keeps the trimmed query and counts matches across cities", () => {
    const view = buildSearchView(items, "  훠궈 ");
    expect(view.query).toBe("훠궈");
    expect(view.total).toBe(2);
    expect(new Set(view.shown.map((i) => i.region))).toEqual(new Set(["dalian", "shanghai"]));
  });

  it("reports zero results without truncation", () => {
    expect(buildSearchView(items, "없는장소")).toMatchObject({ total: 0, shown: [], truncated: false });
  });

  it("caps the rendered results and says it did", () => {
    const many = Array.from({ length: MAX_SHOWN_RESULTS + 5 }, (_, i) => item(`카페${i}`, `咖啡${i}`));
    const view = buildSearchView(many, "카페");
    expect(view.total).toBe(MAX_SHOWN_RESULTS + 5);
    expect(view.shown).toHaveLength(MAX_SHOWN_RESULTS);
    expect(view.truncated).toBe(true);
    expect(buildSearchView(many, "카페", 100).truncated).toBe(false);
  });
});

describe("readSearchQuery", () => {
  it("reads and decodes q", () => {
    expect(readSearchQuery("?q=%E5%A4%96%E6%BB%A9")).toBe("外滩");
    expect(readSearchQuery("?q=%ED%9B%A0%EA%B6%88&x=1")).toBe("훠궈");
    expect(readSearchQuery("?q=a+b")).toBe("a b");
  });

  it("is empty when q is missing", () => {
    expect(readSearchQuery("")).toBe("");
    expect(readSearchQuery("?p=1")).toBe("");
  });
});

describe("countByRegion", () => {
  it("counts places per region", () => {
    expect(countByRegion([{ region: "a" }, { region: "b" }, { region: "a" }])).toEqual({ a: 2, b: 1 });
    expect(countByRegion([])).toEqual({});
  });
});
