import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { count } = vi.hoisted(() => ({ count: vi.fn(async (..._args: unknown[]) => {}) }));
vi.mock("./countClient", () => ({ count }));

function fakeSession({ blocked = false } = {}) {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (blocked) throw new DOMException("막힘", "QuotaExceededError");
      values.set(key, value);
    },
    removeItem: (key: string) => values.delete(key),
  };
}

/** 새 탭 하나. 모듈을 새로 불러 화면 안 기억도 비운다. */
async function openTab(session = fakeSession()) {
  vi.resetModules();
  vi.stubGlobal("window", { sessionStorage: session });
  return { ...(await import("./measure")), session };
}

beforeEach(() => count.mockClear());
afterEach(() => vi.unstubAllGlobals());

describe("track: 자체 숫자로 보내는 것", () => {
  it("방문은 고른 온 곳과 함께 visit 으로 센다", async () => {
    const { track } = await openTab();
    track("visit", { source: "instagram" });
    expect(count).toHaveBeenCalledTimes(1);
    expect(count).toHaveBeenCalledWith("visit", { source: "instagram" });
  });

  it("온 곳이 없거나 모르는 이름이면 countClient 가 주소로 고르게 비워 둔다", async () => {
    const { track } = await openTab();
    track("visit");
    track("visit", { source: "twitter" as never });
    expect(count.mock.calls).toEqual([
      ["visit", { source: undefined }],
      ["visit", { source: undefined }],
    ]);
  });

  it("공유는 share 로, 방법은 보내지 않는다", async () => {
    const { track } = await openTab();
    track("share", { method: "sheet" });
    track("share", { method: "copy" });
    expect(count.mock.calls).toEqual([["share"], ["share"]]);
  });

  it("받은 리스트 열기는 open 과 link 로 센다", async () => {
    const { track } = await openTab();
    track("open_shared", { places: 3 });
    expect(count.mock.calls).toEqual([["open", { source: "link" }]]);
  });

  it("받은 리스트 담기, 옮기기 복사, 지도 열기는 자체 숫자로 세지 않는다", async () => {
    const { track } = await openTab();
    track("shared_list_save", { places: 2 });
    track("carry_copy");
    track("map_open", { target: "app" });
    expect(count).not.toHaveBeenCalled();
  });

  it("서버 화면(window 없음)에서는 아무것도 하지 않는다", async () => {
    vi.resetModules();
    const { track } = await import("./measure");
    track("visit", { source: "kakao" });
    expect(count).not.toHaveBeenCalled();
  });

  it("모르는 이벤트는 버린다", async () => {
    const { track } = await openTab();
    track("page_view" as never);
    expect(count).not.toHaveBeenCalled();
  });

  it("세기가 오류를 던져도 track 은 오류를 내지 않는다", async () => {
    const { track } = await openTab();
    count.mockImplementationOnce(() => {
      throw new Error("멈춤");
    });
    expect(() => track("share")).not.toThrow();
  });
});

describe("safeParams: 허용 목록 밖의 값은 버린다", () => {
  const sensitive = {
    name: "대련 3박 4일",
    keys: ["dalian/xi-ding"],
    key: "dalian/xi-ding",
    q: "훠궈",
    url: "https://gaodelink.pages.dev/list?p=dalian/xi-ding&n=대련",
    href: "/list?p=dalian/xi-ding",
  };

  it("이벤트마다 정한 이름과 값만 남긴다", async () => {
    const { safeParams, TRACK_EVENTS } = await openTab();
    for (const event of TRACK_EVENTS) expect(safeParams(event, sensitive)).toEqual({});
    expect(safeParams("visit", { ...sensitive, source: "kakao" })).toEqual({ source: "kakao" });
    expect(safeParams("share", { ...sensitive, method: "copy" })).toEqual({ method: "copy" });
    expect(safeParams("open_shared", { ...sensitive, places: 3 })).toEqual({ places: 3 });
    expect(safeParams("map_open", { ...sensitive, target: "qr" })).toEqual({ target: "qr" });
  });

  it("다른 이벤트의 이름, 정해진 값 밖의 글자, 이상한 숫자는 버린다", async () => {
    const { safeParams } = await openTab();
    expect(safeParams("share", { source: "kakao", places: 2 })).toEqual({});
    expect(safeParams("share", { method: "https://example.com/?q=훠궈" })).toEqual({});
    expect(safeParams("map_open", { target: "dalian/xi-ding" })).toEqual({});
    expect(safeParams("open_shared", { places: "3" })).toEqual({});
    expect(safeParams("open_shared", { places: -1 })).toEqual({});
    expect(safeParams("open_shared", { places: 1.5 })).toEqual({});
    expect(safeParams("open_shared", { places: 10 ** 6 })).toEqual({});
    expect(safeParams("visit", null)).toEqual({});
    expect(safeParams("visit", "instagram")).toEqual({});
  });

  it("보내는 곳에 넘기는 값에도 민감한 값이 없다", async () => {
    const { track } = await openTab();
    track("visit", { source: "search", ...sensitive } as never);
    track("open_shared", { places: 1, ...sensitive } as never);
    const sent = JSON.stringify(count.mock.calls);
    for (const value of ["대련", "dalian", "훠궈", "http", "/list"]) expect(sent).not.toContain(value);
  });
});

describe("track 의 once: 같은 탭에서 한 번", () => {
  it("같은 값은 한 번만, 다른 값은 따로 알린다", async () => {
    const { track } = await openTab();
    track("open_shared", { places: 2 }, { once: "a,b\n대련" });
    track("open_shared", { places: 2 }, { once: "a,b\n대련" });
    track("open_shared", { places: 1 }, { once: "c\n" });
    expect(count).toHaveBeenCalledTimes(2);
  });

  it("다시 불러도(같은 탭 새로 고침) 한 번이고, 탭에는 해시만 적는다", async () => {
    const first = await openTab();
    first.track("open_shared", {}, { once: "dalian/xi-ding\n대련 여행" });
    const saved = first.session.values.get(first.MEASURE_ONCE_KEY) ?? "";
    expect(saved).toMatch(/^\["open_shared:[0-9a-f]{8}"\]$/);
    expect(saved).not.toContain("dalian");

    const reloaded = await openTab(first.session);
    reloaded.track("open_shared", {}, { once: "dalian/xi-ding\n대련 여행" });
    expect(count).toHaveBeenCalledTimes(1);
  });

  it("새 탭이면 다시 알린다", async () => {
    (await openTab()).track("open_shared", {}, { once: "x" });
    (await openTab()).track("open_shared", {}, { once: "x" });
    expect(count).toHaveBeenCalledTimes(2);
  });

  it("탭 저장소가 막혀도 같은 화면 안에서는 한 번", async () => {
    const { track } = await openTab(fakeSession({ blocked: true }));
    track("open_shared", {}, { once: "x" });
    track("open_shared", {}, { once: "x" });
    expect(count).toHaveBeenCalledTimes(1);
  });
});
