import { describe, expect, it } from "vitest";
import { firstTimeOf, isCountKind, isCountSource, isFirstTime, nextCountState, parseCountState, sourceOf } from "./counts";

describe("이 브라우저가 얼마 만에 왔나", () => {
  it("처음, 이번 달 처음, 오늘 처음, 오늘 또 온 것을 가린다", () => {
    expect(firstTimeOf(undefined, "2027-01-05")).toBe("ever");
    expect(firstTimeOf("", "2027-01-05")).toBe("ever");
    expect(firstTimeOf("2027-01-04", "2027-01-05")).toBe("day");
    expect(firstTimeOf("2027-01-05", "2027-01-05")).toBe("no");
  });

  it("달이 바뀌면 이번 달 처음이다(해가 바뀌어도, 같은 달 다른 해여도)", () => {
    expect(firstTimeOf("2026-12-31", "2027-01-01")).toBe("month");
    expect(firstTimeOf("2027-01-31", "2027-02-01")).toBe("month");
    expect(firstTimeOf("2026-01-20", "2027-01-05")).toBe("month");
  });

  it("종류마다 따로 적는다", () => {
    const first = nextCountState({}, "visit", "2027-01-05");
    expect(first).toEqual({ first: "ever", state: { visit: "2027-01-05" } });
    const share = nextCountState(first.state, "share", "2027-01-05");
    expect(share).toEqual({ first: "ever", state: { visit: "2027-01-05", share: "2027-01-05" } });
    expect(nextCountState(share.state, "visit", "2027-01-05").first).toBe("no");
    expect(nextCountState(share.state, "visit", "2027-02-01")).toEqual({
      first: "month",
      state: { visit: "2027-02-01", share: "2027-01-05" },
    });
  });
});

describe("저장된 상태 읽기", () => {
  it("적은 그대로 읽고, 깨졌거나 모르는 값은 버린다", () => {
    expect(parseCountState('{"visit":"2027-01-05","open":"2027-01-01"}')).toEqual({ visit: "2027-01-05", open: "2027-01-01" });
    expect(parseCountState('{"visit":"어제","share":3,"other":"2027-01-05"}')).toEqual({});
    for (const raw of [null, undefined, "", "{", "null", "[]", '"2027-01-05"']) expect(parseCountState(raw)).toEqual({});
  });
});

describe("값 확인", () => {
  it("정한 이름만 받는다", () => {
    expect(isCountKind("visit")).toBe(true);
    expect(isCountKind("click")).toBe(false);
    expect(isCountSource("link")).toBe(true);
    expect(isCountSource("toString")).toBe(false);
    expect(isFirstTime("month")).toBe(true);
    expect(isFirstTime("week")).toBe(false);
  });
});

describe("어디서 왔나", () => {
  const from = (change: Partial<Parameters<typeof sourceOf>[0]>) =>
    sourceOf({ url: "https://gaodelink.pages.dev/", referrer: "", userAgent: "Mozilla/5.0", ...change });

  it("받은 리스트 링크로 열면 link", () => {
    expect(from({ url: "https://gaodelink.pages.dev/list?p=dalian/a&n=x", userAgent: "KAKAOTALK" })).toBe("link");
    expect(from({ url: "https://gaodelink.pages.dev/list?p=dalian/a", referrer: "https://l.instagram.com/" })).toBe("link");
  });

  it("내 리스트와 브라우저 옮기기는 받은 링크가 아니다", () => {
    expect(from({ url: "https://gaodelink.pages.dev/list" })).toBe("other");
    expect(from({ url: "https://gaodelink.pages.dev/list?p=" })).toBe("other");
    expect(from({ url: "https://gaodelink.pages.dev/list?p=dalian/a&carry=1" })).toBe("other");
  });

  it("인스타그램", () => {
    expect(from({ url: "https://gaodelink.pages.dev/cardnews?utm_source=instagram" })).toBe("instagram");
    expect(from({ url: "https://gaodelink.pages.dev/cardnews?utm_source=Instagram" })).toBe("instagram");
    expect(from({ referrer: "https://l.instagram.com/?u=x" })).toBe("instagram");
    expect(from({ userAgent: "Mozilla/5.0 Instagram 400.0.0.0" })).toBe("instagram");
  });

  it("카카오톡", () => {
    expect(from({ userAgent: "Mozilla/5.0;KAKAOTALK 2511000" })).toBe("kakao");
    expect(from({ referrer: "https://talk.kakao.com/" })).toBe("kakao");
    expect(from({ url: "https://gaodelink.pages.dev/?utm_source=kakao" })).toBe("kakao");
  });

  it("검색", () => {
    expect(from({ referrer: "https://www.google.co.kr/" })).toBe("search");
    expect(from({ referrer: "https://google.com/" })).toBe("search");
    expect(from({ referrer: "https://m.search.naver.com/search.naver?query=x" })).toBe("search");
    expect(from({ referrer: "https://search.daum.net/" })).toBe("search");
    expect(from({ referrer: "https://www.bing.com/" })).toBe("search");
  });

  it("그 밖", () => {
    expect(from({})).toBe("other");
    expect(from({ referrer: "https://notinstagram.com/" })).toBe("other");
    expect(from({ referrer: "https://google.evil.example/" })).toBe("other");
    expect(from({ referrer: "깨진 값" })).toBe("other");
    expect(from({ referrer: "https://gaodelink.pages.dev/beijing" })).toBe("other");
    expect(from({ url: "주소 아님" })).toBe("other");
    expect(from({ url: "https://gaodelink.pages.dev/?utm_source=newsletter" })).toBe("other");
  });
});
