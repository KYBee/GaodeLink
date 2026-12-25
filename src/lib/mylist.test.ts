import { describe, expect, it } from "vitest";
import {
  MY_LIST_MAX,
  MY_LIST_NAME_MAX,
  MY_LIST_STORAGE_KEY,
  addKeys,
  buildShareUrl,
  decodeShare,
  encodeShare,
  normalizeKeys,
  normalizeListName,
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
  it("keeps the storage key, so lists people already saved stay readable", () => {
    expect(MY_LIST_STORAGE_KEY).toBe("gaodelink:mylist:v1");
  });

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

  it("carries the list name next to the places", () => {
    const url = new URL(buildShareUrl("https://gaodelink.pages.dev", ["dalian/xi-ding"], " 대련 3박 & 먹거리 "));
    expect(url.searchParams.get("n")).toBe("대련 3박 & 먹거리");
    expect(decodeShare(url.searchParams.get("p"))).toEqual(["dalian/xi-ding"]);
  });

  it("makes the same link as before when the list has no name", () => {
    const before = "https://gaodelink.pages.dev/list?p=dalian%2Fxi-ding%2Cdalian%2Fheytea";
    const keys = ["dalian/xi-ding", "dalian/heytea"];
    expect(buildShareUrl("https://gaodelink.pages.dev", keys)).toBe(before);
    expect(buildShareUrl("https://gaodelink.pages.dev", keys, "  ")).toBe(before);
  });
});

describe("list name", () => {
  it("is empty when the link has none or only invisible characters", () => {
    expect(normalizeListName(null)).toBe("");
    expect(normalizeListName(" \n\u200b\u202e ")).toBe("");
    expect(normalizeListName("\u200d")).toBe("");
  });

  it("stays on one line and drops characters that flip the text direction", () => {
    expect(normalizeListName("  대련\n\t여행 \u202e일정\u0000 ")).toBe("대련 여행 일정");
  });

  it("is cut at the limit without splitting an emoji in half", () => {
    expect(Array.from(normalizeListName("가".repeat(MY_LIST_NAME_MAX + 5)))).toHaveLength(MY_LIST_NAME_MAX);
    const emoji = normalizeListName("🥟".repeat(MY_LIST_NAME_MAX + 5));
    expect(emoji).toBe("🥟".repeat(MY_LIST_NAME_MAX));
  });
});

describe("합친 장소의 옛 키", () => {
  it("공유 링크와 기기 저장값의 옛 키를 남긴 장소로 바꾸고, 둘 다 있으면 하나만 남긴다", () => {
    expect(decodeShare("shanghai/shanghai-yangs-dumpling,dalian/xi-ding")).toEqual(["shanghai/xiaoyang-shengjian", "dalian/xi-ding"]);
    expect(parseStoredList(JSON.stringify(["beijing/hema-xiansheng", "beijing/hema-fresh"]))).toEqual(["beijing/hema-fresh"]);
  });

  it("옛 키로 담기를 눌러도 남긴 장소를 담고 뺀다", () => {
    expect(toggleKey([], "beijing/hema-xiansheng")).toEqual(["beijing/hema-fresh"]);
    expect(toggleKey(["beijing/hema-fresh"], "beijing/hema-xiansheng")).toEqual([]);
  });

  it("형식만 볼 때는 옛 키를 그대로 둔다", () => {
    expect(normalizeKeys(["beijing/hema-xiansheng", "beijing/hema-fresh"], { resolveAliases: false })).toHaveLength(2);
  });
});
