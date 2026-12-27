import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ANALYTICS_CONSENT_KEY } from "./analyticsConsent";
import { cookieDomains, gaLocation, gaReferrer, gaRoute, sendsPageView } from "./ga";

const SITE = "https://gaodelink.pages.dev";

describe("gaRoute / gaLocation: 보내는 주소는 허용 목록만", () => {
  it("검색어, 받은 리스트, 로그인 결과는 떼고 경로만 남긴다", () => {
    expect(gaLocation(`${SITE}/search?q=%EC%83%81%ED%95%98%EC%9D%B4`)).toEqual({ location: `${SITE}/search`, title: "검색" });
    expect(gaLocation(`${SITE}/list?p=dalian/xi-ding,shanghai/x&n=%EC%9A%B0%EB%A6%AC&carry=1`)?.location).toBe(`${SITE}/list`);
    expect(gaLocation(`${SITE}/list?login=ok#account`)?.location).toBe(`${SITE}/list`);
    expect(gaLocation(`${SITE}/phrases?p=no-coriander`)?.location).toBe(`${SITE}/phrases`);
  });

  it("짧은 링크는 /s 로만 보낸다", () => {
    expect(gaRoute("/s/abc123xyz9")).toEqual({ path: "/s", title: "짧은 공유 링크" });
    expect(gaLocation(`${SITE}/s/abc123xyz9?x=1`)?.location).toBe(`${SITE}/s`);
  });

  it("utm 은 source·medium·campaign 만, 값은 짧은 영문 소문자·숫자·_·- 만", () => {
    const href =
      `${SITE}/cardnews?utm_source=Instagram&utm_medium=social&utm_campaign=%ED%95%9C%EA%B8%80` +
      `&utm_term=secret&utm_content=x&fbclid=abc&gclid=def`;
    expect(gaLocation(href)?.location).toBe(`${SITE}/cardnews?utm_source=instagram&utm_medium=social`);
    expect(gaLocation(`${SITE}/?utm_source=${"a".repeat(41)}`)?.location).toBe(`${SITE}/`);
    expect(gaLocation(`${SITE}/?utm_source=a%20b`)?.location).toBe(`${SITE}/`);
    expect(gaLocation(`${SITE}/?utm_campaign=spring_2027-a`)?.location).toBe(`${SITE}/?utm_campaign=spring_2027-a`);
  });

  it("사이트의 화면 종류는 그대로, 모르는 경로는 /other", () => {
    expect(gaRoute("/")).toEqual({ path: "/", title: "홈" });
    expect(gaRoute("/dalian")).toEqual({ path: "/dalian", title: "도시" });
    expect(gaRoute("/dalian/food/")).toEqual({ path: "/dalian/food", title: "도시 장소 목록" });
    expect(gaRoute("/dalian/place/xi-ding")).toEqual({ path: "/dalian/place/xi-ding", title: "장소 상세" });
    expect(gaRoute("/place/xi-ding")).toEqual({ path: "/place/xi-ding", title: "장소 상세" });
    expect(gaRoute("/shanghai/bundle/night-5")).toEqual({ path: "/shanghai/bundle/night-5", title: "묶음" });
    expect(gaRoute("/blog/beijing-quanjude").title).toBe("블로그 글");
    expect(gaRoute("/cardnews/dalian-food").title).toBe("카드뉴스 상세");
    expect(gaRoute("/privacy").title).toBe("개인정보 처리방침");
    // 이름·글자가 들어갈 수 있는 모양은 보내지 않는다.
    expect(gaRoute("/%EA%B9%80%EC%B2%A0%EC%88%98").path).toBe("/other");
    expect(gaRoute("/someone-name").path).toBe("/other");
    expect(gaRoute("/dalian/unknown").path).toBe("/other");
    expect(gaRoute("/dalian/place/Xi_Ding").path).toBe("/other");
    expect(gaRoute("/blog/a/b").path).toBe("/other");
  });

  it("주소가 아니거나 http(s)가 아니면 null", () => {
    expect(gaLocation("not a url")).toBeNull();
    expect(gaLocation("javascript:alert(1)")).toBeNull();
  });
});

describe("gaReferrer", () => {
  it("밖에서 왔으면 출처만, 사이트 안이면 같은 방법으로 정리한다", () => {
    expect(gaReferrer("https://l.instagram.com/?u=https%3A%2F%2Fgaodelink.pages.dev%2Flist%3Fp%3Dx&e=abc", SITE)).toBe(
      "https://l.instagram.com"
    );
    expect(gaReferrer("https://www.google.com/search?q=%EC%83%81%ED%95%98%EC%9D%B4", SITE)).toBe("https://www.google.com");
    expect(gaReferrer(`${SITE}/search?q=%EC%83%81%ED%95%98%EC%9D%B4`, SITE)).toBe(`${SITE}/search`);
    expect(gaReferrer(`${SITE}/list?p=a&n=b`, SITE)).toBe(`${SITE}/list`);
    expect(gaReferrer(`${SITE}/s/abc`, SITE)).toBe(`${SITE}/s`);
    expect(gaReferrer("android-app://com.instagram.android/", SITE)).toBe("");
    expect(gaReferrer("", SITE)).toBe("");
    expect(gaReferrer("?", SITE)).toBe("");
  });
});

describe("sendsPageView", () => {
  it("운영자 숫자 화면, 받은 리스트, 짧은 링크는 화면 조회를 보내지 않는다", () => {
    expect(sendsPageView(`${SITE}/stats`)).toBe(false);
    expect(sendsPageView(`${SITE}/stats/`)).toBe(false);
    expect(sendsPageView(`${SITE}/list?p=a&n=b`)).toBe(false);
    expect(sendsPageView(`${SITE}/s/abc`)).toBe(false);
    expect(sendsPageView(`${SITE}/list`)).toBe(true);
    expect(sendsPageView(`${SITE}/search?q=x`)).toBe(true);
  });
});

describe("cookieDomains", () => {
  it("지금 주소와 위 도메인(점 있는 것과 없는 것)", () => {
    expect(cookieDomains("gaodelink.pages.dev")).toEqual([
      "gaodelink.pages.dev",
      ".gaodelink.pages.dev",
      "pages.dev",
      ".pages.dev",
    ]);
    expect(cookieDomains("127.0.0.1")).toEqual([]);
    expect(cookieDomains("localhost")).toEqual([]);
  });
});

// ---- 브라우저 흉내 ----

interface CookieWrite {
  raw: string;
}

function fakeBrowser(start: string, { referrer = "", consent }: { referrer?: string; consent?: string } = {}) {
  let url = new URL(start);
  const local = new Map<string, string>();
  if (consent) local.set(ANALYTICS_CONSENT_KEY, consent);
  const jar = new Map<string, string>();
  const writes: CookieWrite[] = [];
  const scripts: { src: string; async: boolean }[] = [];
  const win: Record<string, unknown> = {
    get location() {
      return { href: url.href, origin: url.origin, hostname: url.hostname, pathname: url.pathname };
    },
    localStorage: {
      getItem: (key: string) => local.get(key) ?? null,
      setItem: (key: string, value: string) => void local.set(key, value),
      removeItem: (key: string) => void local.delete(key),
    },
    sessionStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const doc = {
    referrer,
    title: "우리 상하이 리스트 | 고덕링크",
    head: { appendChild: (element: { src: string; async: boolean }) => void scripts.push(element) },
    createElement: () => ({ src: "", async: false }),
    get cookie() {
      return [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
    },
    set cookie(raw: string) {
      writes.push({ raw });
      const [pair] = raw.split(";");
      const [name, value] = pair.split("=");
      if (/max-age=0/i.test(raw)) jar.delete(name.trim());
      else jar.set(name.trim(), value);
    },
  };
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", doc);
  return {
    win,
    local,
    jar,
    writes,
    scripts,
    go: (next: string) => (url = new URL(next, url)),
    /** dataLayer 를 배열의 배열로 */
    calls: () => ((win.dataLayer as ArrayLike<unknown>[] | undefined) ?? []).map((args) => Array.from(args)),
  };
}

async function load() {
  vi.resetModules();
  const ga = await import("./ga");
  const consent = await import("./analyticsConsent");
  const measure = await import("./measure");
  return { ...ga, ...consent, ...measure };
}

const GRANTED = JSON.stringify({ choice: "granted", date: "2027-01-05" });
const DENIED = JSON.stringify({ choice: "denied", date: "2027-01-05" });

function gaOn() {
  vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST123");
  vi.stubEnv("NEXT_PUBLIC_GA_FROM", "2000-01-01");
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_GA_ID", "");
  vi.stubEnv("NEXT_PUBLIC_GA_FROM", "");
  vi.stubEnv("NEXT_PUBLIC_COUNT_FROM", "");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("동의하기 전에는 아무것도 불러오지 않는다", () => {
  for (const [name, consent] of [
    ["고르지 않음", undefined],
    ["거절", DENIED],
    ["모양이 틀린 값", "granted"],
  ] as const) {
    it(`${name}: 태그도, dataLayer 도, 쿠키도 없다`, async () => {
      gaOn();
      const browser = fakeBrowser(`${SITE}/`, { consent });
      const { gaPageView, track } = await load();
      gaPageView();
      track("share", { method: "sheet" });
      track("map_open", { target: "app" });
      expect(browser.scripts).toEqual([]);
      expect(browser.win.dataLayer).toBeUndefined();
      expect(browser.win.gtag).toBeUndefined();
      expect(browser.writes).toEqual([]);
    });
  }

  it("GA가 꺼져 있으면 허용한 브라우저에서도 불러오지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-TEST123");
    vi.stubEnv("NEXT_PUBLIC_GA_FROM", "2999-01-01");
    const browser = fakeBrowser(`${SITE}/`, { consent: GRANTED });
    const { gaPageView, track } = await load();
    gaPageView();
    track("share", { method: "copy" });
    expect(browser.scripts).toEqual([]);
    expect(browser.win.dataLayer).toBeUndefined();
  });
});

describe("허용한 브라우저", () => {
  it("태그를 한 번 불러오고, 광고는 끄고, 정리한 화면 값으로 화면 조회를 보낸다", async () => {
    gaOn();
    const browser = fakeBrowser(`${SITE}/search?q=%EC%83%81%ED%95%98%EC%9D%B4&utm_source=instagram&utm_term=x`, {
      referrer: "https://l.instagram.com/?u=secret",
      consent: GRANTED,
    });
    const { gaPageView } = await load();
    gaPageView();
    gaPageView(); // 같은 화면은 한 번만
    expect(browser.scripts).toEqual([{ src: "https://www.googletagmanager.com/gtag/js?id=G-TEST123", async: true }]);
    const page = {
      page_location: `${SITE}/search?utm_source=instagram`,
      page_title: "검색",
      page_referrer: "https://l.instagram.com",
    };
    const calls = browser.calls();
    expect(calls[0]).toEqual([
      "consent",
      "default",
      { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" },
    ]);
    expect(calls[1][0]).toBe("js");
    expect(calls[2]).toEqual([
      "config",
      "G-TEST123",
      {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_expires: 5184000,
        ...page,
      },
    ]);
    expect(calls.slice(3)).toEqual([["event", "page_view", page]]);
    expect(JSON.stringify(calls)).not.toContain("상하이");
    expect(JSON.stringify(calls)).not.toContain("리스트 |");
  });

  it("화면을 옮기면 앞 화면이 리퍼러가 되고, 받은 리스트는 화면 조회 없이 열기만 보낸다", async () => {
    gaOn();
    const browser = fakeBrowser(`${SITE}/`, { consent: GRANTED });
    const { gaPageView, track } = await load();
    gaPageView();
    browser.go("/dalian/place/xi-ding");
    gaPageView();
    browser.go("/list?p=dalian/xi-ding&n=%EC%9A%B0%EB%A6%AC");
    gaPageView();
    track("open_shared", { places: 2, name: "우리" } as never);
    track("shared_list_save", { places: 1 });
    const events = browser.calls().filter((call) => call[0] === "event");
    expect(events).toEqual([
      ["event", "page_view", { page_location: `${SITE}/`, page_title: "홈", page_referrer: "" }],
      [
        "event",
        "page_view",
        { page_location: `${SITE}/dalian/place/xi-ding`, page_title: "장소 상세", page_referrer: `${SITE}/` },
      ],
      [
        "event",
        "open_shared",
        { places: 2, page_location: `${SITE}/list`, page_title: "리스트", page_referrer: `${SITE}/dalian/place/xi-ding` },
      ],
      [
        "event",
        "shared_list_save",
        { places: 1, page_location: `${SITE}/list`, page_title: "리스트", page_referrer: `${SITE}/dalian/place/xi-ding` },
      ],
    ]);
    expect(JSON.stringify(browser.calls())).not.toMatch(/p=|xi-ding,|우리/);
  });

  it("이벤트는 허용 목록 값만, 방문(visit)은 보내지 않는다", async () => {
    gaOn();
    const browser = fakeBrowser(`${SITE}/stats`, { consent: GRANTED });
    const { gaPageView, track } = await load();
    gaPageView(); // /stats 는 화면 조회 없음
    track("visit", { source: "instagram" });
    expect(browser.win.dataLayer).toBeUndefined();
    browser.go("/list");
    track("share", { method: "sheet", url: "https://x" } as never);
    track("carry_copy");
    track("map_open", { target: "qr" });
    const events = browser.calls().filter((call) => call[0] === "event");
    expect(events.map((call) => [call[1], Object.keys(call[2] as object).sort()])).toEqual([
      ["share", ["method", "page_location", "page_referrer", "page_title"]],
      ["carry_copy", ["page_location", "page_referrer", "page_title"]],
      ["map_open", ["page_location", "page_referrer", "page_title", "target"]],
    ]);
  });

  it("거절로 바꾸면 바로 멈추고 _ga 쿠키를 위 도메인까지 지운다", async () => {
    gaOn();
    const browser = fakeBrowser(`${SITE}/privacy`, { consent: GRANTED });
    browser.jar.set("_ga", "GA1.1.123");
    browser.jar.set("_ga_TEST123", "GS1.1.x");
    browser.jar.set("theme", "dark");
    const { gaPageView, chooseAnalytics, track, readConsent } = await load();
    gaPageView();
    chooseAnalytics("denied");
    expect(readConsent()).toBe("denied");
    expect(browser.win["ga-disable-G-TEST123"]).toBe(true);
    expect(browser.calls().at(-1)).toEqual(["consent", "update", { analytics_storage: "denied" }]);
    expect([...browser.jar.keys()]).toEqual(["theme"]);
    const domains = browser.writes.filter((write) => write.raw.startsWith("_ga=")).map((write) => /domain=([^;]+)/.exec(write.raw)?.[1]);
    expect(domains).toEqual([undefined, "gaodelink.pages.dev", ".gaodelink.pages.dev", "pages.dev", ".pages.dev"]);

    const before = browser.calls().length;
    track("share", { method: "copy" });
    gaPageView();
    expect(browser.calls()).toHaveLength(before);

    // 다시 허용하면 막은 것을 풀고 이어서 보낸다(태그는 다시 불러오지 않는다).
    chooseAnalytics("granted");
    expect(browser.win["ga-disable-G-TEST123"]).toBe(false);
    expect(browser.scripts).toHaveLength(1);
    expect(browser.calls().slice(before).map((call) => call.slice(0, 2))).toEqual([
      ["consent", "update"],
      ["event", "page_view"],
    ]);
  });

  it("안내에서 허용하면 그 화면의 조회를 바로 보낸다", async () => {
    gaOn();
    const browser = fakeBrowser(`${SITE}/cardnews`);
    const { chooseAnalytics, gaPageView } = await load();
    gaPageView();
    expect(browser.scripts).toEqual([]);
    chooseAnalytics("granted");
    expect(browser.scripts).toHaveLength(1);
    expect(browser.calls().filter((call) => call[0] === "event")).toEqual([
      ["event", "page_view", { page_location: `${SITE}/cardnews`, page_title: "카드뉴스", page_referrer: "" }],
    ]);
    expect(JSON.parse(browser.local.get(ANALYTICS_CONSENT_KEY)!)).toMatchObject({ choice: "granted" });
  });
});
