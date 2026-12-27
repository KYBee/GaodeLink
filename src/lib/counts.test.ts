import { describe, expect, it } from "vitest";
import { firstTimeOf, sourceOf, summarizeCounts, type CountRow } from "./counts";
import { hasOpened, koreaDay, parseOpenDate } from "./openDate";

const at = (iso: string) => Date.parse(iso);

describe("날짜", () => {
  it("한국 날짜로 센다", () => {
    expect(koreaDay(at("2026-12-31T14:59:59Z"))).toBe("2026-12-31");
    expect(koreaDay(at("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  });

  it("정한 날 0시(한국)부터 켜지고, 날짜가 없거나 틀리면 꺼져 있다", () => {
    const day = parseOpenDate(" 2027-01-05 ");
    expect(hasOpened(day, at("2027-01-04T14:59:59Z"))).toBe(false);
    expect(hasOpened(day, at("2027-01-04T15:00:00Z"))).toBe(true);
    for (const value of [undefined, "", "1", "true", "2027-1-5", "2027-13-40"]) expect(parseOpenDate(value)).toBeNull();
    expect(hasOpened(null, at("2030-01-01T00:00:00Z"))).toBe(false);
  });
});

describe("이 브라우저가 얼마 만에 왔나", () => {
  it("처음, 이번 달 처음, 오늘 처음, 오늘 또 온 것을 가린다", () => {
    const now = at("2027-01-05T03:00:00Z");
    expect(firstTimeOf("", now)).toBe("ever");
    expect(firstTimeOf("2026-12-31", now)).toBe("month");
    expect(firstTimeOf("2027-01-04", now)).toBe("day");
    expect(firstTimeOf("2027-01-05", now)).toBe("no");
  });
});

describe("어디서 왔나", () => {
  const from = (change: Partial<Parameters<typeof sourceOf>[0]>) =>
    sourceOf({ url: "https://gaodelink.pages.dev/", referrer: "", userAgent: "Mozilla/5.0", ...change });

  it("온 곳의 이름만 고른다", () => {
    expect(from({ url: "https://gaodelink.pages.dev/cardnews?utm_source=instagram" })).toBe("instagram");
    expect(from({ referrer: "https://l.instagram.com/?u=x" })).toBe("instagram");
    expect(from({ userAgent: "Mozilla/5.0 Instagram 400.0" })).toBe("instagram");
    expect(from({ userAgent: "Mozilla/5.0 KAKAOTALK 25.1" })).toBe("kakao");
    expect(from({ referrer: "https://www.google.co.kr/" })).toBe("search");
    expect(from({ referrer: "https://m.search.naver.com/search?query=x" })).toBe("search");
    expect(from({ referrer: "https://notinstagram.com/" })).toBe("other");
    expect(from({ referrer: "깨진 값" })).toBe("other");
    expect(from({ url: "https://gaodelink.pages.dev/list?p=dalian/a", userAgent: "KAKAOTALK" })).toBe("link");
  });
});

describe("합계", () => {
  const row = (day: string, kind: CountRow["kind"], source: CountRow["source"], numbers: number[]): CountRow => ({
    day,
    kind,
    source,
    total: numbers[0],
    day_browsers: numbers[1],
    month_browsers: numbers[2],
    all_browsers: numbers[3],
  });

  it("오늘, 이번 달, 지금까지를 따로 더한다", () => {
    const summary = summarizeCounts(
      [
        row("2026-12-31", "visit", "other", [10, 8, 6, 5]),
        row("2027-01-04", "visit", "instagram", [5, 4, 3, 2]),
        row("2027-01-05", "visit", "instagram", [3, 2, 1, 1]),
        row("2027-01-05", "visit", "other", [1, 1, 1, 0]),
        row("2027-01-05", "share", "other", [2, 1, 1, 1]),
      ],
      at("2027-01-05T03:00:00Z")
    );
    expect(summary.totals.visit).toEqual({
      today: { count: 4, browsers: 3 },
      month: { count: 9, browsers: 5 },
      all: { count: 19, browsers: 8 },
    });
    expect(summary.totals.share.all).toEqual({ count: 2, browsers: 1 });
    expect(summary.totals.open.all).toEqual({ count: 0, browsers: 0 });
    expect(summary.sources[0]).toEqual({ source: "instagram", count: 8, browsers: 4 });
    expect(summary.days).toHaveLength(14);
    expect(summary.days[0]).toMatchObject({ day: "2027-01-05", visit: { count: 4, browsers: 3 }, share: { count: 2 } });
    expect(summary.days[2]).toMatchObject({ day: "2027-01-03", visit: { count: 0, browsers: 0 } });
  });
});
