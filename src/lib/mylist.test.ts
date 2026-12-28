import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MY_LIST_MAX,
  MY_LIST_NAME_MAX,
  MY_LIST_STORAGE_KEY,
  addKeys,
  addMany,
  buildShareUrl,
  decodeShare,
  encodeShare,
  normalizeKeys,
  mergeKeys,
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

describe("여러 곳 한 번에 담기 결과", () => {
  it("새로 담은 곳과 이미 있던 곳을 따로 센다", () => {
    expect(mergeKeys(["dalian/xi-ding"], ["dalian/xi-ding", "dalian/heytea", "dalian/heytea"])).toEqual({
      keys: ["dalian/xi-ding", "dalian/heytea"],
      added: 1,
      already: 1,
      overflow: 0,
    });
  });

  it("형식이 틀린 값은 세지 않고, 옛 키는 남긴 장소로 한 번만 센다", () => {
    expect(mergeKeys(["beijing/hema-fresh"], ["<b>", "beijing/hema-xiansheng", "beijing/hema-fresh"])).toEqual({
      keys: ["beijing/hema-fresh"],
      added: 0,
      already: 1,
      overflow: 0,
    });
  });

  it("100곳을 넘는 곳은 담지 않고 넘친 수로 센다", () => {
    const full = Array.from({ length: MY_LIST_MAX - 1 }, (_, i) => `dalian/p-${i}`);
    const result = mergeKeys(full, ["dalian/p-0", "dalian/a", "dalian/b", "dalian/c"]);
    expect(result).toMatchObject({ added: 1, already: 1, overflow: 2 });
    expect(result.keys).toHaveLength(MY_LIST_MAX);
    expect(result.keys.at(-1)).toBe("dalian/a");
  });
});

describe("이 기기에 담기", () => {
  function fakeStorage({ blocked = false, ignoresWrites = false } = {}) {
    const values = new Map<string, string>();
    return {
      values,
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (blocked) throw new DOMException("막힘", "QuotaExceededError");
        if (!ignoresWrites) values.set(key, value);
      },
      removeItem: (key: string) => values.delete(key),
    };
  }

  function useWindow(localStorage: ReturnType<typeof fakeStorage>) {
    const dispatchEvent = vi.fn();
    vi.stubGlobal("window", { localStorage, dispatchEvent });
    return dispatchEvent;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("담고 저장한 결과를 돌려주고 화면에 알린다", () => {
    const store = fakeStorage();
    store.values.set(MY_LIST_STORAGE_KEY, '["dalian/xi-ding"]');
    const notify = useWindow(store);
    expect(addMany(["dalian/xi-ding", "dalian/heytea"])).toEqual({ added: 1, already: 1, overflow: 0, failed: false });
    expect(parseStoredList(store.values.get(MY_LIST_STORAGE_KEY))).toEqual(["dalian/xi-ding", "dalian/heytea"]);
    expect(notify).toHaveBeenCalled();
  });

  it("새로 담을 곳이 없으면 저장하지 않고 실패로 보지 않는다", () => {
    const store = fakeStorage({ blocked: true });
    useWindow(store);
    expect(addMany(["<b>"])).toEqual({ added: 0, already: 0, overflow: 0, failed: false });
  });

  it("저장이 막히면 담았다고 하지 않는다", () => {
    useWindow(fakeStorage({ blocked: true }));
    expect(addMany(["dalian/xi-ding", "dalian/heytea"])).toEqual({ added: 0, already: 0, overflow: 0, failed: true });
  });

  it("오류 없이 저장을 건너뛰는 브라우저도 실패로 본다", () => {
    useWindow(fakeStorage({ ignoresWrites: true }));
    expect(addMany(["dalian/xi-ding"])).toMatchObject({ added: 0, failed: true });
  });

  it("저장소를 열 수조차 없어도 실패로 본다", () => {
    vi.stubGlobal("window", {
      get localStorage(): Storage {
        throw new DOMException("막힘", "SecurityError");
      },
      dispatchEvent: vi.fn(),
    });
    expect(addMany(["dalian/xi-ding"])).toMatchObject({ added: 0, failed: true });
  });
});
