import { describe, expect, it } from "vitest";
import { buildCarryUrl, carrySaveMessage, inAppName, isCarryUrl, listOpenKind, targetBrowserName } from "./carry";

const IPHONE_INSTAGRAM =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0";
const ANDROID_KAKAO =
  "Mozilla/5.0 (Linux; Android 15; SM-S928N; wv) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36 KAKAOTALK 10.9.0";
const MAC_CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36";

describe("carry links", () => {
  it("is always the long list link with carry=1", () => {
    const url = new URL(buildCarryUrl("https://gaodelink.pages.dev", ["dalian/xi-ding", "shanghai/shanghai-the-bund"], "대련 여행"));
    expect(url.pathname).toBe("/list");
    expect(url.searchParams.get("p")).toBe("dalian/xi-ding,shanghai/shanghai-the-bund");
    expect(url.searchParams.get("n")).toBe("대련 여행");
    expect(url.searchParams.get("carry")).toBe("1");
  });

  it("leaves the name out when there is none", () => {
    const url = new URL(buildCarryUrl("https://gaodelink.pages.dev", ["dalian/xi-ding"]));
    expect(url.searchParams.has("n")).toBe(false);
    expect(isCarryUrl(url)).toBe(true);
  });

  it("tells a carried list from a received one and from my own list", () => {
    expect(listOpenKind("p=dalian/xi-ding&carry=1")).toBe("carry");
    expect(listOpenKind("?p=dalian/xi-ding&n=x&carry=1")).toBe("carry");
    expect(listOpenKind("p=dalian/xi-ding")).toBe("shared");
    expect(listOpenKind("p=dalian/xi-ding&carry=0")).toBe("shared");
    expect(listOpenKind("")).toBe("own");
    // 장소가 없으면 옮겨 온 것도 받은 것도 아니다.
    expect(listOpenKind("carry=1")).toBe("own");
    expect(listOpenKind("p=<script>&carry=1")).toBe("own");
    expect(listOpenKind(new URLSearchParams({ p: "dalian/xi-ding", carry: "1" }))).toBe("carry");
  });

  it("recognises carry urls only on the list page", () => {
    expect(isCarryUrl("https://gaodelink.pages.dev/list?p=dalian/xi-ding&carry=1")).toBe(true);
    expect(isCarryUrl("/list/?p=dalian/xi-ding&carry=1")).toBe(true);
    expect(isCarryUrl("/list?p=dalian/xi-ding")).toBe(false);
    expect(isCarryUrl("/s/abc?carry=1")).toBe(false);
    expect(isCarryUrl("/dalian?p=dalian/xi-ding&carry=1")).toBe(false);
    expect(isCarryUrl("http://[bad")).toBe(false);
  });
});

describe("carry wording", () => {
  it("names the browser to paste into", () => {
    expect(targetBrowserName(IPHONE_INSTAGRAM)).toBe("사파리");
    expect(targetBrowserName(ANDROID_KAKAO)).toBe("크롬");
    expect(targetBrowserName(MAC_CHROME)).toBe("사파리나 크롬");
  });

  it("names the app the page is open in", () => {
    expect(inAppName(IPHONE_INSTAGRAM)).toBe("인스타그램");
    expect(inAppName(ANDROID_KAKAO)).toBe("카카오톡");
    expect(inAppName("Mozilla/5.0 (Linux; Android 15; wv) Chrome/143.0 Mobile")).toBe("이 앱");
  });

  it("says what happened when a carried list is saved", () => {
    expect(carrySaveMessage({ added: 2, already: 0, overflow: 0, failed: false })).toBe("2곳을 이 브라우저에 저장했어요.");
    expect(carrySaveMessage({ added: 2, already: 1, overflow: 0, failed: false })).toBe(
      "2곳을 이 브라우저에 저장했어요. 이미 있던 1곳은 그대로 두었어요."
    );
    expect(carrySaveMessage({ added: 0, already: 3, overflow: 0, failed: false })).toBe("모두 이미 이 브라우저에 있어요.");
    expect(carrySaveMessage({ added: 1, already: 0, overflow: 2, failed: false })).toBe(
      "1곳을 이 브라우저에 저장했어요. 리스트는 100곳까지라 2곳은 저장하지 못했어요."
    );
    expect(carrySaveMessage({ added: 0, already: 0, overflow: 0, failed: true })).toMatch(/저장을 막았어요/);
  });
});
