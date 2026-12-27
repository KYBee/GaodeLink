import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const CHROME = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36";

function fakeStorage({ blocked = false } = {}) {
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

type FakeStorage = ReturnType<typeof fakeStorage>;

interface Browser {
  local: FakeStorage;
  session: FakeStorage;
  fetch: ReturnType<typeof vi.fn>;
  href?: string;
  referrer?: string;
  userAgent?: string;
  webdriver?: boolean;
  localThrows?: boolean;
  sessionThrows?: boolean;
}

/** 새 탭 하나. 모듈을 새로 불러 화면 안 기억도 비운다. */
async function openTab(browser: Browser) {
  vi.resetModules();
  vi.stubGlobal("window", {
    get localStorage() {
      if (browser.localThrows) throw new DOMException("막힘", "SecurityError");
      return browser.local;
    },
    get sessionStorage() {
      if (browser.sessionThrows) throw new DOMException("막힘", "SecurityError");
      return browser.session;
    },
    location: { href: browser.href ?? "https://gaodelink.pages.dev/" },
  });
  vi.stubGlobal("document", { referrer: browser.referrer ?? "" });
  vi.stubGlobal("navigator", { userAgent: browser.userAgent ?? CHROME, webdriver: browser.webdriver ?? false });
  vi.stubGlobal("fetch", browser.fetch);
  return import("./countClient");
}

function newBrowser(change: Partial<Browser> = {}): Browser {
  return {
    local: fakeStorage(),
    session: fakeStorage(),
    fetch: vi.fn(async () => new Response(null, { status: 204 })),
    ...change,
  };
}

const sent = (browser: Browser) =>
  browser.fetch.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));
const stored = (browser: Browser) => JSON.parse(browser.local.values.get("gaodelink:count:v1") ?? "{}");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-05T03:00:00Z")); // 한국 2027-01-05 12시
  vi.stubEnv("NEXT_PUBLIC_COUNT_FROM", "2027-01-05");
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("보내는 모양", () => {
  it("쿠키 없이 keepalive 로, 종류·온 곳·처음 여부만 보낸다", async () => {
    const browser = newBrowser({ href: "https://gaodelink.pages.dev/cardnews?utm_source=instagram" });
    const { count } = await openTab(browser);
    await count("visit");
    expect(browser.fetch).toHaveBeenCalledTimes(1);
    expect(browser.fetch).toHaveBeenCalledWith("/api/public/count", {
      method: "POST",
      credentials: "omit",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ kind: "visit", source: "instagram", first: "ever" }),
    });
    expect(stored(browser)).toEqual({ visit: "2027-01-05" });
  });

  it("정해 준 온 곳을 쓰고, 모르는 값이면 주소로 고른다", async () => {
    const browser = newBrowser({ referrer: "https://www.google.com/" });
    const { count } = await openTab(browser);
    await count("share", { source: "kakao" });
    await count("share", { source: "toString" as never });
    expect(sent(browser).map((body) => body.source)).toEqual(["kakao", "search"]);
  });

  it("보내기 전에 날짜를 먼저 적는다", async () => {
    const browser = newBrowser();
    let whileSending: unknown = null;
    browser.fetch.mockImplementation(async () => {
      whileSending = stored(browser);
      return new Response(null, { status: 204 });
    });
    const { count } = await openTab(browser);
    await count("open");
    expect(whileSending).toEqual({ open: "2027-01-05" });
  });
});

describe("세지 않는 경우", () => {
  it("숫자 세기 스위치가 꺼져 있으면 아무것도 하지 않는다", async () => {
    for (const value of ["", "2027-01-06", "아무 값"]) {
      vi.stubEnv("NEXT_PUBLIC_COUNT_FROM", value);
      const browser = newBrowser();
      const { count } = await openTab(browser);
      await count("visit");
      await count("share");
      expect(browser.fetch).not.toHaveBeenCalled();
      expect(browser.local.values.size).toBe(0);
      expect(browser.session.values.size).toBe(0);
    }
  });

  it("로그인 스위치와 상관없이 숫자 스위치만 본다", async () => {
    vi.stubEnv("NEXT_PUBLIC_ACCOUNT_PROVIDERS", "");
    const browser = newBrowser();
    const { count } = await openTab(browser);
    await count("visit");
    expect(browser.fetch).toHaveBeenCalledTimes(1);
  });

  it("자동 시험 브라우저와 검색 로봇은 세지 않는다", async () => {
    for (const change of [
      { webdriver: true },
      { userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" },
      { userAgent: "Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd) crawler" },
      { userAgent: `${CHROME} HeadlessChrome` },
    ]) {
      const browser = newBrowser(change);
      const { count } = await openTab(browser);
      await count("visit");
      expect(browser.fetch).not.toHaveBeenCalled();
      expect(browser.local.values.size).toBe(0);
    }
  });

  it("이름에 bot 이 들어간 휴대폰은 사람으로 센다", async () => {
    const browser = newBrowser({ userAgent: CHROME.replace("Pixel 9", "CUBOT X30") });
    const { count } = await openTab(browser);
    await count("visit");
    expect(browser.fetch).toHaveBeenCalledTimes(1);
  });

  it("제외 스위치를 켠 브라우저는 세지 않는다", async () => {
    const browser = newBrowser();
    const { count, writeCountSkip, readCountSkip } = await openTab(browser);
    writeCountSkip(true);
    expect(browser.local.values.get("gaodelink:count-skip")).toBe("1");
    expect(readCountSkip()).toBe(true);
    await count("visit");
    await count("share");
    expect(browser.fetch).not.toHaveBeenCalled();
    writeCountSkip(false);
    await count("share");
    expect(browser.fetch).toHaveBeenCalledTimes(1);
  });
});

describe("탭과 날짜", () => {
  it("방문과 열기는 탭 하나에 한 번, 공유는 할 때마다 센다", async () => {
    const browser = newBrowser();
    const { count } = await openTab(browser);
    await count("visit");
    await count("visit");
    await count("open");
    await count("open");
    await count("share");
    await count("share");
    expect(sent(browser)).toEqual([
      { kind: "visit", source: "other", first: "ever" },
      { kind: "open", source: "other", first: "ever" },
      { kind: "share", source: "other", first: "ever" },
      { kind: "share", source: "other", first: "no" },
    ]);
    expect(JSON.parse(browser.session.values.get("gaodelink:count-tab:v1") ?? "[]")).toEqual(["visit", "open"]);
  });

  it("새로고침해도 같은 탭이면 다시 세지 않는다", async () => {
    const browser = newBrowser();
    await (await openTab(browser)).count("visit");
    await (await openTab(browser)).count("visit");
    expect(browser.fetch).toHaveBeenCalledTimes(1);
  });

  it("새 탭이면 다시 세지만, 같은 날이면 처음이 아니다", async () => {
    const browser = newBrowser();
    await (await openTab(browser)).count("visit");
    browser.session = fakeStorage();
    await (await openTab(browser)).count("visit");
    expect(sent(browser).map((body) => body.first)).toEqual(["ever", "no"]);
  });

  it("한국 날짜로 오늘·이번 달 처음을 가린다", async () => {
    const browser = newBrowser();
    browser.local.values.set("gaodelink:count:v1", JSON.stringify({ visit: "2027-01-31", share: "2027-02-01" }));
    vi.stubEnv("NEXT_PUBLIC_COUNT_FROM", "2027-01-01");

    vi.setSystemTime(new Date("2027-01-31T14:59:59Z")); // 한국 1월 31일 23:59:59
    await (await openTab(browser)).count("visit");
    browser.session = fakeStorage();
    vi.setSystemTime(new Date("2027-01-31T15:00:00Z")); // 한국 2월 1일 0시
    await (await openTab(browser)).count("visit");
    browser.session = fakeStorage();
    vi.setSystemTime(new Date("2027-02-02T01:00:00Z"));
    await (await openTab(browser)).count("visit");

    expect(sent(browser).map((body) => body.first)).toEqual(["no", "month", "day"]);
    expect(stored(browser)).toEqual({ visit: "2027-02-02", share: "2027-02-01" });
  });
});

describe("서버에 닿지 못했을 때", () => {
  it("네트워크 오류면 적은 날짜와 탭 표시를 되돌려 다음에 다시 센다", async () => {
    const browser = newBrowser();
    browser.local.values.set("gaodelink:count:v1", JSON.stringify({ visit: "2027-01-04", share: "2027-01-05" }));
    browser.fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    const { count } = await openTab(browser);
    await expect(count("visit")).resolves.toBeUndefined();
    expect(stored(browser)).toEqual({ visit: "2027-01-04", share: "2027-01-05" });
    expect(JSON.parse(browser.session.values.get("gaodelink:count-tab:v1") ?? "[]")).toEqual([]);

    await count("visit");
    expect(sent(browser).map((body) => body.first)).toEqual(["day", "day"]);
    expect(stored(browser)).toEqual({ visit: "2027-01-05", share: "2027-01-05" });
  });

  it("처음 센 날짜도 지워서 되돌린다", async () => {
    const browser = newBrowser();
    browser.fetch.mockResolvedValueOnce(new Response(null, { status: 503 }));
    const { count } = await openTab(browser);
    await count("share");
    expect(stored(browser)).toEqual({});
    await count("share");
    expect(sent(browser).map((body) => body.first)).toEqual(["ever", "ever"]);
  });

  it("서버가 받고 거절한 4xx 는 되돌리지 않는다", async () => {
    const browser = newBrowser();
    browser.fetch.mockResolvedValueOnce(new Response(null, { status: 400 }));
    const { count } = await openTab(browser);
    await count("visit");
    expect(stored(browser)).toEqual({ visit: "2027-01-05" });
  });

  it("그사이 다른 탭이 고친 날짜는 건드리지 않는다", async () => {
    const browser = newBrowser();
    browser.fetch.mockImplementationOnce(async () => {
      browser.local.values.set("gaodelink:count:v1", JSON.stringify({ visit: "2027-01-06" }));
      throw new TypeError("Failed to fetch");
    });
    const { count } = await openTab(browser);
    await count("visit");
    expect(stored(browser)).toEqual({ visit: "2027-01-06" });
  });
});

describe("저장소가 막힌 브라우저", () => {
  it("저장소를 열 수 없으면 처음으로 보내지 않고, 같은 화면에서는 한 번만 센다", async () => {
    const browser = newBrowser({ localThrows: true, sessionThrows: true });
    const { count, readCountSkip, writeCountSkip } = await openTab(browser);
    expect(readCountSkip()).toBe(false);
    expect(() => writeCountSkip(true)).not.toThrow();
    await expect(count("visit")).resolves.toBeUndefined();
    await count("visit");
    await count("share");
    expect(sent(browser)).toEqual([
      { kind: "visit", source: "other", first: "no" },
      { kind: "share", source: "other", first: "no" },
    ]);
  });

  it("적기가 막히면 처음으로 보내지 않는다", async () => {
    const browser = newBrowser({ local: fakeStorage({ blocked: true }), session: fakeStorage({ blocked: true }) });
    const { count } = await openTab(browser);
    await count("open");
    await count("open");
    expect(sent(browser)).toEqual([{ kind: "open", source: "other", first: "no" }]);
  });

  it("깨진 값이 적혀 있으면 버리고 처음으로 센다", async () => {
    const browser = newBrowser();
    browser.local.values.set("gaodelink:count:v1", "{깨짐");
    browser.session.values.set("gaodelink:count-tab:v1", '{"visit":1}');
    const { count } = await openTab(browser);
    await count("visit");
    expect(sent(browser)).toEqual([{ kind: "visit", source: "other", first: "ever" }]);
  });
});

it("받은 리스트 링크로 열면 온 곳은 link", async () => {
  const browser = newBrowser({ href: "https://gaodelink.pages.dev/list?p=dalian/xi-ding", userAgent: `${CHROME};KAKAOTALK 2511000` });
  const { count } = await openTab(browser);
  await count("open");
  expect(sent(browser)).toEqual([{ kind: "open", source: "link", first: "ever" }]);
});
