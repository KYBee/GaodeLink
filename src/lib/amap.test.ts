import { expect, test, vi } from "vitest";
import { buildAmapLink } from "./amap";

function readParams(url: string): URLSearchParams {
  return new URL(url).searchParams;
}

test("travel + poiid still uses search links for web/mobile", () => {
  const place = {
    category: "travel",
    region: "dalian",
    region_code: "210200",
    amap_poiid: "B0FFTEST01",
    name_zh: "星海广场",
  };

  const webUrl = buildAmapLink(place, "web");
  const mobileUrl = buildAmapLink(place, "mobile");

  expect(webUrl.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(readParams(webUrl).get("keyword")).toBe("星海广场");
  expect(readParams(webUrl).get("city")).toBe("210200");
  expect(readParams(webUrl).get("view")).toBe("list");
  expect(readParams(webUrl).get("callnative")).toBe("0");
  expect(readParams(webUrl).get("src")).toBe("gaodelink");
  expect(readParams(webUrl).has("poiid")).toBe(false);

  expect(mobileUrl.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(readParams(mobileUrl).get("keyword")).toBe("星海广场");
  expect(readParams(mobileUrl).get("city")).toBe("210200");
  expect(readParams(mobileUrl).get("view")).toBe("list");
  expect(readParams(mobileUrl).get("callnative")).toBe("1");
  expect(readParams(mobileUrl).get("src")).toBe("gaodelink");
  expect(readParams(mobileUrl).has("poiid")).toBe(false);
});

test("travel without poiid falls back to search links", () => {
  const place = {
    category: "travel",
    region: "dalian",
    region_code: "210200",
    name_zh: "老虎滩海洋公园",
  };

  const webUrl = buildAmapLink(place, "web");
  const mobileUrl = buildAmapLink(place, "mobile");

  expect(webUrl.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(webUrl.endsWith("#search")).toBe(false);
  expect(readParams(webUrl).get("keyword")).toBe("老虎滩海洋公园");
  expect(readParams(webUrl).get("city")).toBe("210200");
  expect(readParams(webUrl).get("view")).toBe("list");
  expect(readParams(webUrl).get("callnative")).toBe("0");

  expect(mobileUrl.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(readParams(mobileUrl).get("keyword")).toBe("老虎滩海洋公园");
  expect(readParams(mobileUrl).get("city")).toBe("210200");
});

test("food/mart and legacy shopping always use search links", () => {
  const food = {
    category: "food",
    region: "qingdao",
    region_code: "370200",
    name_zh: "春和楼",
  };
  const shopping = {
    category: "shopping",
    region: "dalian",
    region_code: "210200",
    name_zh: "名创优品",
  };

  const foodWeb = buildAmapLink(food, "web");
  const foodMobile = buildAmapLink(food, "mobile");
  const shoppingWeb = buildAmapLink(shopping, "web");

  expect(foodWeb.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(foodWeb.endsWith("#search")).toBe(false);
  expect(foodMobile.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(shoppingWeb.startsWith("https://uri.amap.com/search?")).toBe(true);
});

test("city priority uses region_code first, then legacy, then region fallback", () => {
  const regionCodeFirst = buildAmapLink(
    {
      category: "mart",
      region: "dalian",
      region_code: "210200",
      amap_search_city: "370200",
      name_zh: "名创优品",
    },
    "web"
  );
  expect(readParams(regionCodeFirst).get("city")).toBe("210200");

  const legacySecond = buildAmapLink(
    {
      category: "mart",
      region: "dalian",
      amap_search_city: "210200",
      name_zh: "名创优品",
    },
    "web"
  );
  expect(readParams(legacySecond).get("city")).toBe("210200");

  const regionFallback = buildAmapLink(
    {
      category: "mart",
      region: "qingdao",
      name_zh: "名创优品",
    },
    "web"
  );
  expect(readParams(regionFallback).get("city")).toBe("370200");
});

test("runtime search data overrides stored amap uri", () => {
  const webUrl = buildAmapLink(
    {
      category: "mart",
      region: "shanghai",
      amap_uri: "https://uri.amap.com/search?keyword=old&city=310000",
      amap_search_keyword: "南京路",
    },
    "web"
  );

  expect(webUrl.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(readParams(webUrl).get("keyword")).toBe("南京路");
});

test("falls back to official stored amap uri with device-safe callnative", () => {
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  const rawUri =
    "https://uri.amap.com/search?keyword=old&city=310000&callnative=1";
  const webUrl = buildAmapLink(
    {
      category: "mart",
      amap_uri: rawUri,
    },
    "web"
  );

  expect(webUrl.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(readParams(webUrl).get("keyword")).toBe("old");
  expect(readParams(webUrl).get("city")).toBe("310000");
  expect(readParams(webUrl).get("callnative")).toBe("0");
  expect(warnSpy).not.toHaveBeenCalled();
  warnSpy.mockRestore();
});

test("stored amap uri fallback uses current city priority", () => {
  const webUrl = buildAmapLink(
    {
      region: "dalian",
      region_code: "210200",
      amap_search_city: "310000",
      amap_uri: "https://uri.amap.com/search?keyword=old&city=999999",
    },
    "web"
  );

  expect(readParams(webUrl).get("keyword")).toBe("old");
  expect(readParams(webUrl).get("city")).toBe("210200");
});

test("does not fall back to stored search uri without keyword", () => {
  const webUrl = buildAmapLink(
    {
      region: "dalian",
      region_code: "210200",
      amap_uri: "https://uri.amap.com/search?city=999999",
    },
    "web"
  );

  expect(readParams(webUrl).get("keyword")).toBe("");
  expect(readParams(webUrl).get("city")).toBe("210200");
});

test("does not fall back to stored poidetail amap uri", () => {
  const withSearchText = buildAmapLink(
    {
      category: "travel",
      region: "dalian",
      region_code: "210200",
      name_zh: "星海广场",
      amap_uri: "https://uri.amap.com/poidetail?poiid=B0FFTEST01&callnative=1",
    },
    "web"
  );

  expect(withSearchText.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(readParams(withSearchText).get("keyword")).toBe("星海广场");
  expect(readParams(withSearchText).has("poiid")).toBe(false);

  const withoutSearchText = buildAmapLink(
    {
      category: "travel",
      region_code: "210200",
      amap_uri: "https://uri.amap.com/poidetail?poiid=B0FFTEST01&callnative=1",
    },
    "web"
  );

  expect(withoutSearchText.startsWith("https://uri.amap.com/search?")).toBe(
    true
  );
  expect(readParams(withoutSearchText).has("poiid")).toBe(false);
});

test("web links do not return non-official stored map URLs", () => {
  const webUrl = buildAmapLink(
    {
      category: "mart",
      region_code: "310000",
      amap_uri: "https://example.com/search?keyword=old",
    },
    "web"
  );

  expect(webUrl.startsWith("https://uri.amap.com/search?")).toBe(true);
  expect(readParams(webUrl).get("callnative")).toBe("0");
});

test("keyword/query encoding and hint concatenation are correct", () => {
  const place = {
    category: "mart",
    region: "dalian",
    region_code: "210200",
    amap_search_keyword: "名创优品",
    amap_search_hint: "高新万达店",
  };

  const webUrl = buildAmapLink(place, "web");
  const mobileUrl = buildAmapLink(place, "mobile");

  expect(readParams(webUrl).get("keyword")).toBe("名创优品 高新万达店");
  expect(readParams(mobileUrl).get("keyword")).toBe("名创优品 高新万达店");
  expect(readParams(webUrl).get("keyword")).not.toContain("青岛");
  expect(readParams(webUrl).get("keyword")).not.toContain("大连");
  expect(readParams(mobileUrl).get("keyword")).not.toContain("青岛");
  expect(readParams(mobileUrl).get("keyword")).not.toContain("大连");
});

test("search text normalizes ascii punctuation that can trip external filters", () => {
  const webUrl = buildAmapLink(
    {
      category: "mart",
      region: "shanghai",
      region_code: "310000",
      amap_search_keyword: "M&M's 上海旗舰店",
    },
    "web"
  );

  expect(readParams(webUrl).get("keyword")).toBe("M＆M’s 上海旗舰店");
});

test("omits city and warns when no city source exists", () => {
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

  const webUrl = buildAmapLink(
    {
      category: "mart",
      region: "unknown-region",
      name_zh: "测试门店",
    },
    "web"
  );

  expect(readParams(webUrl).has("city")).toBe(false);
  expect(warnSpy).toHaveBeenCalledTimes(1);
  expect(warnSpy.mock.calls[0]?.[0]).toContain("Missing city code");
  warnSpy.mockRestore();
});
