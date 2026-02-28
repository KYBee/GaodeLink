import { expect, test, vi } from "vitest";
import { buildAmapMobileUrl, buildAmapWebUrl } from "./amap";
import { REGIONS } from "./constants";

function readParams(url: string): URLSearchParams {
  return new URL(url).searchParams;
}

test("buildAmapWebUrl keeps params minimal (no callnative/innersrc/view)", () => {
  const url = buildAmapWebUrl({
    region: "shanghai",
    region_code: "310000",
    name_ko: "미니소",
    name_zh: "名创优品",
    amap_search_keyword: "名创优品",
    amap_search_hint: "南京西路818广场店",
  });
  const params = readParams(url);

  expect(url.startsWith("https://ditu.amap.com/search?")).toBe(true);
  expect(params.get("query")).toBe("名创优品 南京西路818广场店");
  expect(params.get("city")).toBe("310000");
  expect(params.get("src")).toBe("gaodelink");
  expect(params.has("view")).toBe(false);
  expect(params.has("callnative")).toBe(false);
  expect(params.has("innersrc")).toBe(false);
});

test("buildAmapMobileUrl includes callnative/view/src", () => {
  const url = buildAmapMobileUrl({
    region: "beijing",
    region_code: "110000",
    name_ko: "희차",
    name_zh: "喜茶",
    amap_search_keyword: "喜茶",
  });
  const params = readParams(url);

  expect(url.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(params.get("keyword")).toBe("喜茶");
  expect(params.get("view")).toBe("list");
  expect(params.get("callnative")).toBe("1");
  expect(params.get("src")).toBe("gaodelink");
});

test("uses region_code as source of truth for city", () => {
  const dalianWeb = buildAmapWebUrl({
    region: "dalian",
    region_code: "210200",
    name_ko: "MINISO",
    name_zh: "名创优品",
    amap_search_city: "370200",
  });
  const qingdaoWeb = buildAmapWebUrl({
    region: "qingdao",
    region_code: "370200",
    name_ko: "MINISO",
    name_zh: "名创优品",
    amap_search_city: "210200",
  });

  expect(readParams(dalianWeb).get("city")).toBe("210200");
  expect(readParams(qingdaoWeb).get("city")).toBe("370200");
  expect(readParams(dalianWeb).get("query")).not.toContain("青岛");
});

test("falls back to legacy amap_search_city when region_code is missing", () => {
  const webUrl = buildAmapWebUrl({
    region: "dalian",
    name_ko: "MINISO",
    name_zh: "名创优品",
    amap_search_city: "210200",
  });

  expect(readParams(webUrl).get("city")).toBe("210200");
});

test("query/keyword encoding remains safe for CJK and spaces", () => {
  const webUrl = buildAmapWebUrl({
    region: "qingdao",
    region_code: "370200",
    name_ko: "칭다오 맥주 박물관",
    name_zh: "青岛 啤酒博物馆",
    amap_search_hint: "台东 步行街",
  });
  const mobileUrl = buildAmapMobileUrl({
    region: "qingdao",
    region_code: "370200",
    name_ko: "칭다오 맥주 박물관",
    name_zh: "青岛 啤酒博物馆",
    amap_search_hint: "台东 步行街",
  });

  expect(webUrl).toContain("query=");
  expect(mobileUrl).toContain("keyword=");
  expect(webUrl).toContain("city=370200");
  expect(mobileUrl).toContain("city=370200");

  const webParams = readParams(webUrl);
  const mobileParams = readParams(mobileUrl);
  expect(webParams.get("query")).toBe("青岛 啤酒博物馆 台东 步行街");
  expect(mobileParams.get("keyword")).toBe("青岛 啤酒博物馆 台东 步行街");

  const encodedWebQuery = new URL(webUrl).search.split("query=")[1]?.split("&")[0];
  const encodedMobileKeyword = new URL(mobileUrl).search
    .split("keyword=")[1]
    ?.split("&")[0];
  expect(encodedWebQuery).toContain("%E9%9D%92%E5%B2%9B");
  expect(encodedMobileKeyword).toContain("%E9%9D%92%E5%B2%9B");
  expect(encodedWebQuery).toContain("+");
  expect(encodedMobileKeyword).toContain("+");
});

test("omits city and warns when no amap_search_city and unknown region", () => {
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

  const webUrl = buildAmapWebUrl({
    region: "unknown-region",
    name_ko: "테스트",
    name_zh: "测试",
  });
  const mobileUrl = buildAmapMobileUrl({
    region: "unknown-region",
    name_ko: "테스트",
    name_zh: "测试",
  });

  expect(readParams(webUrl).has("city")).toBe(false);
  expect(readParams(mobileUrl).has("city")).toBe(false);
  expect(warnSpy).toHaveBeenCalledTimes(2);
  expect(warnSpy.mock.calls[0]?.[0]).toContain("Missing city code");
  expect(warnSpy.mock.calls[1]?.[0]).toContain("Missing city code");

  warnSpy.mockRestore();
});

test("keyword only uses base keyword and optional hint (no city-name auto append)", () => {
  const webUrl = buildAmapWebUrl({
    region: "dalian",
    region_code: "210200",
    name_ko: "MINISO",
    name_zh: "名创优品",
    amap_search_keyword: "名创优品",
  });
  const mobileUrl = buildAmapMobileUrl({
    region: "dalian",
    region_code: "210200",
    name_ko: "MINISO",
    name_zh: "名创优品",
    amap_search_keyword: "名创优品",
    amap_search_hint: "高新万达店",
  });

  expect(readParams(webUrl).get("query")).toBe("名创优品");
  expect(readParams(mobileUrl).get("keyword")).toBe("名创优品 高新万达店");
  expect(readParams(webUrl).get("query")).not.toContain("青岛");
  expect(readParams(webUrl).get("query")).not.toContain("大连");
  expect(readParams(mobileUrl).get("keyword")).not.toContain("青岛");
  expect(readParams(mobileUrl).get("keyword")).not.toContain("大连");
});

test("region zh labels are correct for dalian and qingdao", () => {
  const qingdao = REGIONS.find((region) => region.id === "qingdao");
  const dalian = REGIONS.find((region) => region.id === "dalian");

  expect(qingdao?.label_zh).toBe("青岛");
  expect(dalian?.label_zh).toBe("大连");
});
