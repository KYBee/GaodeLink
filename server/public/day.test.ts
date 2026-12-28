import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isOpenFrom, koreaDay, parseDay, utcDay } from "./day";

describe("서버 날짜", () => {
  it("한국 날짜는 UTC 15시에 넘어가고, UTC 날짜는 0시에 넘어간다", () => {
    expect(koreaDay(Date.UTC(2026, 11, 22, 14, 59, 59))).toBe("2026-12-22");
    expect(koreaDay(Date.UTC(2026, 11, 22, 15, 0, 0))).toBe("2026-12-23");
    expect(utcDay(Date.UTC(2026, 11, 22, 23, 59, 59))).toBe("2026-12-22");
  });

  it("달력에 없는 날이나 다른 모양은 날짜가 아니다", () => {
    expect(parseDay(" 2027-01-05 ")).toBe("2027-01-05");
    for (const value of [undefined, null, "", "2027-1-5", "2027-02-30", "2027-13-01", "20270105", "x"]) {
      expect(parseDay(value)).toBeNull();
    }
  });

  it("켜는 날 한국 0시부터 켜지고, 값이 없거나 틀리면 꺼져 있다", () => {
    expect(isOpenFrom("2026-12-23", Date.UTC(2026, 11, 22, 14, 59, 59))).toBe(false);
    expect(isOpenFrom("2026-12-23", Date.UTC(2026, 11, 22, 15, 0, 0))).toBe(true);
    for (const value of [undefined, "", "2026-02-30", "곧"]) expect(isOpenFrom(value, Date.UTC(2030, 0, 1))).toBe(false);
  });

  it("날짜 더하기와 날 수는 달과 해를 넘는다", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
    expect(daysBetween("2026-12-01", "2026-12-01")).toBe(1);
    expect(daysBetween("2026-12-01", "2027-03-02")).toBe(92);
  });
});
