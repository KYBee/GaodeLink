import { describe, expect, it } from "vitest";
import {
  MY_LIST_MAX,
  addKeys,
  buildShareUrl,
  decodeShare,
  encodeShare,
  normalizeKeys,
  parseStoredList,
  placeKey,
  toggleKey,
} from "./mylist";

describe("my list keys", () => {
  it("names a place by its region and slug", () => {
    expect(placeKey({ region: "dalian", slug: "xi-ding" })).toBe("dalian/xi-ding");
  });

  it("drops malformed entries and duplicates but keeps the saved order", () => {
    expect(
      normalizeKeys(["dalian/xi-ding", "<script>", 3, "dalian/xi-ding", "shanghai/shanghai-the-bund"])
    ).toEqual(["dalian/xi-ding", "shanghai/shanghai-the-bund"]);
  });

  it("caps the list so a crafted link cannot grow it without bound", () => {
    const many = Array.from({ length: MY_LIST_MAX + 20 }, (_, i) => `dalian/p-${i}`);
    expect(normalizeKeys(many)).toHaveLength(MY_LIST_MAX);
  });
});

describe("stored list", () => {
  it("reads back what was stored", () => {
    expect(parseStoredList('["dalian/xi-ding"]')).toEqual(["dalian/xi-ding"]);
  });

  it("treats broken or foreign storage contents as an empty list", () => {
    expect(parseStoredList("not json")).toEqual([]);
    expect(parseStoredList('{"a":1}')).toEqual([]);
    expect(parseStoredList(null)).toEqual([]);
  });
});

describe("saving and removing", () => {
  it("adds a place that is not saved and removes one that is", () => {
    const saved = toggleKey([], "dalian/xi-ding");
    expect(saved).toEqual(["dalian/xi-ding"]);
    expect(toggleKey(saved, "dalian/xi-ding")).toEqual([]);
  });

  it("merges a shared list into mine without duplicating places", () => {
    expect(addKeys(["dalian/xi-ding"], ["dalian/xi-ding", "dalian/heytea"])).toEqual([
      "dalian/xi-ding",
      "dalian/heytea",
    ]);
  });
});

describe("share link", () => {
  it("round-trips a list through the link", () => {
    const keys = ["dalian/xi-ding", "shanghai/shanghai-the-bund"];
    const url = new URL(buildShareUrl("https://gaodelink.pages.dev", keys));
    expect(url.pathname).toBe("/list");
    expect(decodeShare(url.searchParams.get("p"))).toEqual(keys);
  });

  it("ignores junk in a hand-edited link", () => {
    expect(decodeShare("dalian/xi-ding,,../../etc,javascript:alert(1)")).toEqual(["dalian/xi-ding"]);
    expect(encodeShare(["bad key"])).toBe("");
  });
});
