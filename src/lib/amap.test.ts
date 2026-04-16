import test from "node:test";
import assert from "node:assert/strict";
import { buildAmapSearchUrl, resolveAmapPlaceUrl } from "./amap";

test("buildAmapSearchUrl falls back to default city when string city is blank", () => {
  const url = buildAmapSearchUrl("外滩", "");

  assert.equal(
    url,
    "https://uri.amap.com/search?keyword=%E5%A4%96%E6%BB%A9&city=310000&view=list&callnative=1&src=gaodelink"
  );
});

test("buildAmapSearchUrl falls back to default city when object city is blank", () => {
  const url = buildAmapSearchUrl({ keyword: "外滩", city: "   " });

  assert.equal(
    url,
    "https://uri.amap.com/search?keyword=%E5%A4%96%E6%BB%A9&city=310000&view=list&callnative=1&src=gaodelink"
  );
});

test("resolveAmapPlaceUrl prefers runtime search url over stored amap uri", () => {
  const url = resolveAmapPlaceUrl({
    amapUri: "https://uri.amap.com/search?keyword=old&city=310000",
    searchKeyword: "南京路",
    searchCity: "310000",
  });

  assert.equal(
    url,
    "https://uri.amap.com/search?keyword=%E5%8D%97%E4%BA%AC%E8%B7%AF&city=310000&view=list&callnative=1&src=gaodelink"
  );
});

test("resolveAmapPlaceUrl falls back to stored amap uri when no runtime search input exists", () => {
  const url = resolveAmapPlaceUrl({
    amapUri: "https://uri.amap.com/search?keyword=old&city=310000",
  });

  assert.equal(url, "https://uri.amap.com/search?keyword=old&city=310000");
});
