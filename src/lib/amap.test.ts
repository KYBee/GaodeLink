import test from "node:test";
import assert from "node:assert/strict";
import { buildAmapSearchUrl } from "./amap";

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
