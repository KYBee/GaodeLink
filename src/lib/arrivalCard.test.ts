import { describe, expect, it } from "vitest";
import {
  extractArrivalValues,
  extractDates,
  extractFlights,
  findAddress,
  findAirport,
  stayDays,
} from "./arrivalCard";

const TODAY = "2026-12-13";

// Trip.com 한국어 항공권 화면을 글자로 옮긴 모양 (예시 값)
const FLIGHT_TEXT = `
예약 완료
예약일 2026.11.30
가는 편 12월 20일 (일)
09:05 ICN 인천국제공항 T1
→ 10:10 PVG 상하이 푸둥 국제공항 T1
대한항공 KE 893 · 2시간 5분
오는 편 12월 24일 (목)
11:40 PVG → 15:00 ICN
대한항공 KE894
`;

// Trip.com 한국어 숙소 예약 화면 (예시 값)
const HOTEL_TEXT = `
예약 확인
아틀란티스 상하이 와이탄 호텔
Atour Hotel Shanghai The Bund
주소
上海市黄浦区四川中路261号
체크인 2026년 12월 20일
체크아웃 2026년 12월 24일
`;

describe("extractFlights", () => {
  it("finds flight numbers with or without a space, in order, without repeats", () => {
    expect(extractFlights(FLIGHT_TEXT)).toEqual(["KE893", "KE894"]);
    expect(extractFlights("mu 5042 / 7C8601 / MU5042")).toEqual(["MU5042", "7C8601"]);
  });

  it("ignores codes that are not airlines on Korea-China routes", () => {
    expect(extractFlights("T1 터미널 PM 12 AB1234")).toEqual([]);
  });
});

describe("extractDates", () => {
  it("reads Korean, numeric and English dates and fills a missing year with the next one", () => {
    expect(extractDates("12월 20일 · 2027-01-03 · Jan 5", TODAY)).toEqual(["2026-12-20", "2027-01-03", "2027-01-05"]);
    expect(extractDates("Check-in: 20 Dec 2026, Check-out: Dec 24, 2026", TODAY)).toEqual([
      "2026-12-20",
      "2026-12-24",
    ]);
    expect(extractDates("12月20日", TODAY)).toEqual(["2026-12-20"]);
  });

  it("drops impossible dates", () => {
    expect(extractDates("2026-02-30 13월 1일", TODAY)).toEqual([]);
  });
});

describe("findAirport", () => {
  it("uses the first Chinese airport, by code or by local name", () => {
    expect(findAirport(FLIGHT_TEXT)?.code).toBe("PVG");
    expect(findAirport("인천 → 다싱")?.code).toBe("PKX");
    expect(findAirport("ICN 인천 → GMP 김포")).toBeNull();
  });
});

describe("findAddress", () => {
  it("takes the line after an address label", () => {
    expect(findAddress(["주소", "上海市黄浦区四川中路261号"])).toBe("上海市黄浦区四川中路261号");
    expect(findAddress(["Address: No. 261 Sichuan Middle Road, Huangpu, Shanghai"])).toBe(
      "No. 261 Sichuan Middle Road, Huangpu, Shanghai"
    );
  });

  it("falls back to a line that looks like a Chinese street address", () => {
    expect(findAddress(["홍길동님", "大连市中山区人民路23号", "02-123-4567"])).toBe("大连市中山区人民路23号");
  });
});

describe("extractArrivalValues", () => {
  it("fills the arrival card fields from flight and hotel screens together", () => {
    const values = extractArrivalValues(`${FLIGHT_TEXT}\n${HOTEL_TEXT}`, TODAY);
    expect(values).toMatchObject({
      entryFlight: "KE893",
      exitFlight: "KE894",
      entryDate: "2026-12-20",
      exitDate: "2026-12-24",
      city: "Shanghai",
      hotelName: "아틀란티스 상하이 와이탄 호텔",
      address: "上海市黄浦区四川中路261号",
    });
    expect(values.entryAirport?.nameZh).toBe("上海浦东国际机场");
  });

  it("ignores the past booking date when trip dates are upcoming", () => {
    expect(extractArrivalValues(FLIGHT_TEXT, TODAY).entryDate).toBe("2026-12-20");
  });

  it("returns empty values for unrelated text", () => {
    const values = extractArrivalValues("안녕하세요", TODAY);
    expect(values.entryFlight).toBe("");
    expect(values.entryAirport).toBeNull();
    expect(values.address).toBe("");
  });
});

describe("stayDays", () => {
  it("counts the arrival day as day one", () => {
    expect(stayDays("2026-12-20", "2026-12-24")).toBe(5);
    expect(stayDays("2026-12-20", "2027-01-18")).toBe(30);
    expect(stayDays("2026-12-20", "")).toBeNull();
  });
});
