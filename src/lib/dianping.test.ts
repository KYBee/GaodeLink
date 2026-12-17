import { describe, expect, it } from "vitest";
import { getDianpingState, isDianpingUrl } from "./dianping";

describe("isDianpingUrl", () => {
  it("디엔핑 웹 주소와 앱 공유 짧은 주소를 받는다", () => {
    expect(isDianpingUrl("https://www.dianping.com/shop/k135H9w7fdjirj0Y")).toBe(true);
    expect(isDianpingUrl("https://m.dianping.com/shopshare/k135H9w7fdjirj0Y")).toBe(true);
    expect(isDianpingUrl("https://dpurl.cn/abc123")).toBe(true);
  });

  it("다른 주소와 http는 막는다", () => {
    expect(isDianpingUrl("http://www.dianping.com/shop/x")).toBe(false);
    expect(isDianpingUrl("https://evil-dianping.com/shop/x")).toBe(false);
    expect(isDianpingUrl("javascript:alert(1)")).toBe(false);
    expect(isDianpingUrl("디엔핑")).toBe(false);
  });
});

describe("getDianpingState", () => {
  it("주소가 있으면 링크, null이면 없음, 안 찾아봤으면 아무것도 안 띄운다", () => {
    expect(getDianpingState({ dianping_url: "https://www.dianping.com/shop/x" })).toEqual({
      kind: "link",
      url: "https://www.dianping.com/shop/x",
    });
    expect(getDianpingState({ dianping_url: null })).toEqual({ kind: "none" });
    expect(getDianpingState({})).toBeUndefined();
    expect(getDianpingState({ dianping_url: "https://example.com" })).toBeUndefined();
  });
});
