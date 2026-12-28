import { describe, expect, it } from "vitest";
import { isOpenFrom, koreaDay, parseOpenDate } from "./openDate";

const at = (iso: string) => Date.parse(iso);

describe("한국 날짜", () => {
  it("UTC 15시에 다음 날이 된다", () => {
    expect(koreaDay(at("2026-12-31T14:59:59.999Z"))).toBe("2026-12-31");
    expect(koreaDay(at("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  });
});

describe("정한 날부터 켜기", () => {
  it("그날 한국 0시부터 켜진다", () => {
    expect(isOpenFrom("2027-01-05", at("2027-01-04T14:59:59.999Z"))).toBe(false);
    expect(isOpenFrom("2027-01-05", at("2027-01-04T15:00:00Z"))).toBe(true);
    expect(isOpenFrom("2027-01-05", at("2030-06-01T00:00:00Z"))).toBe(true);
  });

  it("앞뒤 빈칸은 무시한다", () => {
    expect(isOpenFrom(" 2027-01-05\n", at("2027-01-05T00:00:00Z"))).toBe(true);
  });

  it("값이 없거나 날짜가 아니면 꺼져 있다", () => {
    const later = at("2099-01-01T00:00:00Z");
    for (const value of [undefined, "", " ", "1", "true", "2027-1-5", "2027/01/05", "2027-13-01", "2027-02-30", "2027-01-05T00:00"]) {
      expect(isOpenFrom(value, later)).toBe(false);
      expect(parseOpenDate(value)).toBeNull();
    }
  });

  it("윤날도 달력대로 본다", () => {
    expect(parseOpenDate("2028-02-29")).toBe("2028-02-29");
    expect(parseOpenDate("2027-02-29")).toBeNull();
  });

  it("시각이 숫자가 아니면 꺼져 있다", () => {
    expect(isOpenFrom("2027-01-05", Number.NaN)).toBe(false);
  });

  it("시각을 주지 않으면 지금으로 본다", () => {
    expect(isOpenFrom("2000-01-01")).toBe(true);
    expect(isOpenFrom("9999-12-31")).toBe(false);
  });
});
