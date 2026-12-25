import { describe, expect, it } from "vitest";
import {
  categoryCards,
  categoryTabs,
  countByCategory,
  missingKeys,
  rankLabel,
  resolveRegion,
} from "./cityOverview";

const place = (category: string, name_ko: string) => ({ category, name_ko });

const PLACES = [
  place("travel", "성해광장"),
  place("food", "시딩"),
  place("travel", "동방수성"),
  place("travel", "어인부두"),
  place("travel", "노호탄"),
  place("mart", "까르푸"),
  place("food", "따띠춘빙"),
];

describe("resolveRegion", () => {
  it("returns the known city with Hanzi and tagline", () => {
    expect(resolveRegion("dalian")).toMatchObject({ label_ko: "대련", label_zh: "大连" });
  });

  it("builds a fallback for an unknown id", () => {
    expect(resolveRegion("suzhou")).toMatchObject({ id: "suzhou", label_ko: "suzhou", label_zh: "SUZHOU" });
  });
});

describe("countByCategory", () => {
  it("counts each category and keeps zeros", () => {
    expect(countByCategory(PLACES)).toEqual({ travel: 4, food: 2, mart: 1 });
    expect(countByCategory([])).toEqual({ travel: 0, food: 0, mart: 0 });
  });

  it("ignores categories it does not know", () => {
    expect(countByCategory([place("shopping", "x")])).toEqual({ travel: 0, food: 0, mart: 0 });
  });
});

describe("categoryTabs", () => {
  it("keeps the CATEGORIES order with Korean labels and counts", () => {
    expect(categoryTabs({ mart: 5, travel: 6, food: 16 })).toEqual([
      { id: "travel", label: "여행지", count: 6 },
      { id: "food", label: "맛집", count: 16 },
      { id: "mart", label: "마트·쇼핑", count: 5 },
    ]);
  });

  it("drops categories with no places", () => {
    expect(categoryTabs({ travel: 3, food: 0 }).map((tab) => tab.id)).toEqual(["travel"]);
  });
});

describe("categoryCards", () => {
  it("uses the first three place names as the subtitle", () => {
    const [travel, food] = categoryCards(PLACES);
    expect(travel).toMatchObject({ id: "travel", count: 4, subtitle: "성해광장, 동방수성, 어인부두" });
    expect(food).toMatchObject({ id: "food", count: 2, subtitle: "시딩, 따띠춘빙" });
  });

  it("shows the blurb for mart instead of store names", () => {
    const mart = categoryCards(PLACES).find((card) => card.id === "mart");
    expect(mart?.subtitle).toBe("장 보기와 기념품");
  });

  it("does not repeat chain names and honours the sample size", () => {
    const cards = categoryCards([place("food", "헤이티"), place("food", "헤이티"), place("food", "시딩")], 1);
    expect(cards[0].subtitle).toBe("헤이티");
    expect(categoryCards([place("food", "헤이티"), place("food", "헤이티"), place("food", "시딩")])[0].subtitle).toBe(
      "헤이티, 시딩"
    );
  });

  it("skips empty categories", () => {
    expect(categoryCards([place("food", "시딩")]).map((card) => card.id)).toEqual(["food"]);
  });
});

describe("rankLabel", () => {
  it("pads to two digits from 1", () => {
    expect(rankLabel(0)).toBe("01");
    expect(rankLabel(4)).toBe("05");
    expect(rankLabel(11)).toBe("12");
  });
});

describe("missingKeys", () => {
  it("returns wanted keys not yet saved, in order", () => {
    expect(missingKeys(["dalian/b"], ["dalian/a", "dalian/b", "dalian/c"])).toEqual(["dalian/a", "dalian/c"]);
  });

  it("is empty when everything is saved", () => {
    expect(missingKeys(["dalian/a", "dalian/b", "x/y"], ["dalian/b", "dalian/a"])).toEqual([]);
  });
});
