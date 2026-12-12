import { describe, expect, it } from "vitest";
import { bundleCategorySummary, bundlePath, parseBundles } from "./bundles";

const KNOWN = new Set(["dalian/xi-ding", "dalian/waipojia", "dalian/xinghai-square"]);

describe("parseBundles", () => {
  it("keeps a valid bundle and its place order", () => {
    const [bundle] = parseBundles(
      [{ id: "night", region: "dalian", title: "대련 저녁", places: ["dalian/waipojia", "dalian/xi-ding"] }],
      KNOWN
    );
    expect(bundle.places).toEqual(["dalian/waipojia", "dalian/xi-ding"]);
  });

  it("drops places that are not published and duplicate keys", () => {
    const [bundle] = parseBundles(
      [{ id: "a", region: "dalian", title: "A", places: ["dalian/xi-ding", "dalian/gone", "dalian/xi-ding", "BAD KEY"] }],
      KNOWN
    );
    expect(bundle.places).toEqual(["dalian/xi-ding"]);
  });

  it("drops a bundle with no places left, a bad id, or no title", () => {
    expect(
      parseBundles(
        [
          { id: "empty", region: "dalian", title: "빈 묶음", places: ["dalian/gone"] },
          { id: "Bad Id", region: "dalian", title: "x", places: ["dalian/xi-ding"] },
          { id: "notitle", region: "dalian", title: "  ", places: ["dalian/xi-ding"] },
          null,
          "x",
        ],
        KNOWN
      )
    ).toEqual([]);
  });

  it("keeps only the first of two bundles with the same id in one city", () => {
    const list = parseBundles(
      [
        { id: "a", region: "dalian", title: "첫째", places: ["dalian/xi-ding"] },
        { id: "a", region: "dalian", title: "둘째", places: ["dalian/waipojia"] },
      ],
      KNOWN
    );
    expect(list.map((b) => b.title)).toEqual(["첫째"]);
  });

  it("returns an empty list for non-array input", () => {
    expect(parseBundles({}, KNOWN)).toEqual([]);
    expect(parseBundles(undefined, KNOWN)).toEqual([]);
  });
});

describe("bundle helpers", () => {
  it("builds the region-scoped bundle URL", () => {
    expect(bundlePath({ region: "dalian", id: "dalian-dinner-5" })).toBe("/dalian/bundle/dalian-dinner-5");
  });

  it("summarizes categories in travel, food, mart order", () => {
    const labels = { travel: "여행지", food: "맛집", mart: "마트" };
    expect(bundleCategorySummary(["food", "travel", "food", "travel", "travel", "travel"], labels)).toBe("여행지 4 · 맛집 2");
    expect(bundleCategorySummary(["food", "food"], labels)).toBe("맛집 2");
  });
});
