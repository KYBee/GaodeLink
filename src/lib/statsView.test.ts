import { describe, expect, it } from "vitest";
import {
  longDay,
  parseStatsAnswer,
  problemOf,
  shortDay,
  statsStart,
  statsWindows,
  summarizeStats,
  type StatsRow,
} from "./statsView";

const row = (day: string, kind: StatsRow["kind"], source: StatsRow["source"], total: number, browsers: [number, number, number]): StatsRow => ({
  day,
  kind,
  source,
  total,
  day_browsers: browsers[0],
  month_browsers: browsers[1],
  all_browsers: browsers[2],
});

describe("statsStart", () => {
  it("세기를 켠 날이 없으면 이번 달과 최근 14일 가운데 이른 날부터", () => {
    expect(statsStart(undefined, "2027-01-05")).toBe("2026-12-23");
    expect(statsStart("", "2027-01-20")).toBe("2027-01-01");
    expect(statsStart("잘못된 값", "2027-01-20")).toBe("2027-01-01");
  });

  it("세기를 켠 날이 더 이르면 그날부터, 늦으면 무시", () => {
    expect(statsStart("2026-10-01", "2027-01-05")).toBe("2026-10-01");
    expect(statsStart("2027-01-04", "2027-01-05")).toBe("2026-12-23");
    expect(statsStart("2027-03-01", "2027-01-05")).toBe("2026-12-23");
  });

  it("3년보다 앞은 읽지 않는다", () => {
    const start = statsStart("2020-01-01", "2027-01-05");
    expect(start).toBe("2023-12-29");
    const windows = statsWindows(start, "2027-01-05");
    expect(windows).toHaveLength(12);
    expect(windows.at(-1)?.from).toBe(start);
  });
});

describe("statsWindows", () => {
  it("92일씩 자르고 최근 기간이 먼저", () => {
    expect(statsWindows("2026-12-23", "2027-01-05")).toEqual([{ from: "2026-12-23", to: "2027-01-05" }]);
    const windows = statsWindows("2026-06-01", "2027-01-05");
    expect(windows).toEqual([
      { from: "2026-10-06", to: "2027-01-05" },
      { from: "2026-07-06", to: "2026-10-05" },
      { from: "2026-06-01", to: "2026-07-05" },
    ]);
  });

  it("상한(12번)을 넘지 않는다", () => {
    expect(statsWindows("2000-01-01", "2027-01-05")).toHaveLength(12);
  });
});

describe("problemOf", () => {
  it("401은 로그인, 403은 다른 계정, 나머지는 실패", () => {
    expect(problemOf(401)).toBe("signed_out");
    expect(problemOf(403)).toBe("not_owner");
    for (const status of [400, 404, 500, 503, 0]) expect(problemOf(status)).toBe("failed");
  });
});

describe("parseStatsAnswer", () => {
  it("모양이 다르면 null", () => {
    expect(parseStatsAnswer(null)).toBeNull();
    expect(parseStatsAnswer({ error: "x" })).toBeNull();
  });

  it("모르는 종류와 날짜가 아닌 값은 버리고, 숫자가 아니면 0", () => {
    const answer = parseStatsAnswer({
      days: [
        { day: "2027-01-05", kind: "visit", source: "instagram", total: 3, day_browsers: 2, month_browsers: "x", all_browsers: -1 },
        { day: "2027-01-05", kind: "save", source: "other", total: 1 },
        { day: "어제", kind: "visit", source: "other", total: 1 },
        { day: "2027-01-05", kind: "share", source: "모름", total: 2 },
      ],
      stoppedDays: ["2027-01-04", 3, "x"],
    });
    expect(answer).toEqual({
      days: [
        row("2027-01-05", "visit", "instagram", 3, [2, 0, 0]),
        row("2027-01-05", "share", null, 2, [0, 0, 0]),
      ],
      stoppedDays: ["2027-01-04"],
    });
  });
});

describe("summarizeStats", () => {
  const today = "2027-01-05";
  const view = summarizeStats(
    [
      {
        days: [
          row("2027-01-05", "visit", "instagram", 1234, [980, 300, 120]),
          row("2027-01-05", "visit", "kakao", 10, [8, 2, 1]),
          row("2027-01-03", "visit", "kakao", 50, [40, 10, 5]),
          row("2026-12-30", "visit", "other", 20, [18, 18, 10]),
          row("2027-01-05", "share", "other", 7, [5, 3, 2]),
          row("2027-01-04", "open", "link", 3, [3, 2, 2]),
          row("2026-12-01", "visit", "other", 99, [9, 9, 9]),
        ],
        stoppedDays: ["2027-01-04", "2026-12-01"],
      },
      // 겹친 기간에서 같은 줄이 또 와도 한 번만
      { days: [row("2027-01-03", "visit", "kakao", 50, [40, 10, 5])], stoppedDays: ["2027-01-04"] },
    ],
    today,
    "2026-12-23"
  );

  it("오늘은 day_browsers, 이번 달은 month_browsers, 전체는 all_browsers 를 더한다", () => {
    expect(view.totals.visit).toEqual({
      today: { count: 1244, browsers: 988 },
      month: { count: 1294, browsers: 312 },
      all: { count: 1314, browsers: 136 },
    });
    expect(view.totals.share.today).toEqual({ count: 7, browsers: 5 });
    expect(view.totals.open).toEqual({
      today: { count: 0, browsers: 0 },
      month: { count: 3, browsers: 2 },
      all: { count: 3, browsers: 2 },
    });
  });

  it("온 곳은 이번 달 건수로, 방문이 많은 순", () => {
    expect(view.sources.map((item) => item.source)).toEqual(["instagram", "kakao", "other", "link", "search"]);
    expect(view.sources[0]).toEqual({ source: "instagram", visit: 1234, share: 0, open: 0 });
    expect(view.sources[2]).toEqual({ source: "other", visit: 0, share: 7, open: 0 });
  });

  it("최근 14일은 오늘부터 거꾸로, 빈 날은 0", () => {
    expect(view.days).toHaveLength(14);
    expect(view.days[0]).toEqual({ day: "2027-01-05", visit: 1244, share: 7, open: 0 });
    expect(view.days[1]).toEqual({ day: "2027-01-04", visit: 0, share: 0, open: 3 });
    expect(view.days[13].day).toBe("2026-12-23");
  });

  it("기간 밖 멈춘 날은 빼고 한 번씩", () => {
    expect(view.stoppedDays).toEqual(["2027-01-04"]);
  });
});

describe("날짜 글자", () => {
  it("짧게, 길게", () => {
    expect(shortDay("2027-01-05")).toBe("1.5 화");
    expect(longDay("2027-01-05", "2027-01-20")).toBe("1월 5일");
    expect(longDay("2026-12-31", "2027-01-05")).toBe("2026년 12월 31일");
  });
});
