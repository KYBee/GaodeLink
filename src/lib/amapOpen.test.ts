import { describe, expect, it } from "vitest";
import { buildAmapOpenTarget } from "./amap";

const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";
const DESKTOP = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131 Safari/537.36";
const ORIGIN = "https://gaodelink.pages.dev";

const yuyuan = { region: "shanghai", region_code: "310000", name_ko: "예원", name_zh: "豫园", amap_search_keyword: "豫园", amap_search_city: "310000" };

function intentParts(url: string) {
  const [head, ...rest] = url.split("#Intent;");
  return { query: new URL(head.replace("intent://", "https://x/")).searchParams, extras: rest.join("").split(";") };
}

describe("opening a place from an Android phone", () => {
  it("opens the Amap app directly, because the mobile site no longer shows results", () => {
    const target = buildAmapOpenTarget(yuyuan, ANDROID, ORIGIN);
    expect(target.kind).toBe("android-app");
    const { query, extras } = intentParts(target.url);
    expect(target.url.startsWith("intent://poi?")).toBe(true);
    expect(query.get("keywords")).toBe("豫园");
    expect(extras).toContain("scheme=androidamap");
    expect(extras).toContain("package=com.autonavi.minimap");
  });

  it("sends people without the app to a help page that carries the Chinese name to copy", () => {
    const target = buildAmapOpenTarget(yuyuan, ANDROID, ORIGIN);
    if (target.kind !== "android-app") throw new Error("expected android-app");
    const fallback = new URL(target.fallbackUrl);
    expect(fallback.origin + fallback.pathname).toBe(`${ORIGIN}/amap-app`);
    expect(fallback.searchParams.get("zh")).toBe("豫园");
    expect(target.url).toContain(`S.browser_fallback_url=${encodeURIComponent(target.fallbackUrl)}`);
  });

  it("searches by the name alone, because a city prefix makes the app find nothing", () => {
    const target = buildAmapOpenTarget({ ...yuyuan, region: "dalian", name_zh: "喜鼎", amap_search_keyword: "喜鼎" }, ANDROID, ORIGIN);
    expect(intentParts(target.url).query.get("keywords")).toBe("喜鼎");
  });
});

describe("opening a place elsewhere", () => {
  it("keeps the official web link on iPhone and desktop", () => {
    for (const [ua, callnative] of [[IPHONE, "1"], [DESKTOP, "0"]] as const) {
      const target = buildAmapOpenTarget(yuyuan, ua, ORIGIN);
      expect(target.kind).toBe("web");
      const url = new URL(target.url);
      expect(url.origin).toBe("https://uri.amap.com");
      expect(url.searchParams.get("keyword")).toBe("豫园");
      expect(url.searchParams.get("city")).toBe("310000");
      expect(url.searchParams.get("callnative")).toBe(callnative);
    }
  });
});
