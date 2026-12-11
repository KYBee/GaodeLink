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

  it("keeps the name clean and scopes a chain to its city with map bounds", () => {
    const heytea = { region: "dalian", region_code: "210200", name_ko: "헤이티", name_zh: "喜茶", amap_search_keyword: "喜茶", amap_search_city: "210200" };
    const { query } = intentParts(buildAmapOpenTarget(heytea, ANDROID, ORIGIN).url);
    expect(query.get("keywords")).toBe("喜茶");
    const [lat1, lon1, lat2, lon2] = ["lat1", "lon1", "lat2", "lon2"].map((key) => Number(query.get(key)));
    // 대련 시내(38.91, 121.61)와 뤼순(38.82, 121.26)이 모두 범위 안에 있어야 한다.
    for (const [lat, lon] of [[38.91, 121.61], [38.82, 121.26]]) {
      expect(lat).toBeLessThan(lat1);
      expect(lat).toBeGreaterThan(lat2);
      expect(lon).toBeGreaterThan(lon1);
      expect(lon).toBeLessThan(lon2);
    }
  });

  it("falls back to the name alone for a region without known bounds", () => {
    const { query } = intentParts(buildAmapOpenTarget({ ...yuyuan, region: "somewhere-new" }, ANDROID, ORIGIN).url);
    expect(query.get("keywords")).toBe("豫园");
    expect(query.has("lat1")).toBe(false);
  });
});

describe("opening a place elsewhere", () => {
  it("keeps the official web link on desktop, where the web map still works", () => {
    const target = buildAmapOpenTarget(yuyuan, DESKTOP, ORIGIN);
    expect(target.kind).toBe("web");
    const url = new URL(target.url);
    expect(url.origin).toBe("https://uri.amap.com");
    expect(url.searchParams.get("keyword")).toBe("豫园");
    expect(url.searchParams.get("city")).toBe("310000");
    expect(url.searchParams.get("callnative")).toBe("0");
  });

  it("opens the Amap app on iPhone too, with the install help as the way out", () => {
    const target = buildAmapOpenTarget(yuyuan, IPHONE, ORIGIN);
    if (target.kind !== "ios-app") throw new Error("expected ios-app");
    const url = new URL(target.url.replace("iosamap://", "https://x/"));
    expect(target.url.startsWith("iosamap://poi?")).toBe(true);
    expect(url.searchParams.get("name")).toBe("豫园");
    expect(Number(url.searchParams.get("lat1"))).toBeGreaterThan(31.23);
    expect(new URL(target.fallbackUrl).pathname).toBe("/amap-app");
  });
});
