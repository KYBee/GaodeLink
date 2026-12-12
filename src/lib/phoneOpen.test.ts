import { describe, expect, it } from "vitest";
import { phoneOpenCaption, phoneOpenTarget, withSubjectParticle } from "./phoneOpen";

describe("withSubjectParticle", () => {
  it("uses 이 after a final consonant and 가 after a vowel", () => {
    expect(withSubjectParticle("시딩")).toBe("시딩이");
    expect(withSubjectParticle("와이탄")).toBe("와이탄이");
    expect(withSubjectParticle("헤이티")).toBe("헤이티가");
  });

  it("looks at the last Hangul syllable past brackets and spaces", () => {
    expect(withSubjectParticle("와이탄(번드)")).toBe("와이탄(번드)가");
    expect(withSubjectParticle(" 서안로 야시장 ")).toBe("서안로 야시장이");
  });

  it("falls back to 이(가) without Hangul", () => {
    expect(withSubjectParticle("KFC")).toBe("KFC이(가)");
  });
});

describe("phoneOpenCaption", () => {
  it("tells a chain store opens as a list of branches", () => {
    expect(phoneOpenTarget("헤이티", true)).toBe("헤이티 지점 목록이 열려요.");
    expect(phoneOpenCaption("헤이티", true)).toBe("폰 카메라로 찍으면 고덕지도에서 헤이티 지점 목록이 열려요.");
  });

  it("names a single place with the right particle", () => {
    expect(phoneOpenCaption("와이탄(번드)", false)).toBe("폰 카메라로 찍으면 고덕지도에서 와이탄(번드)가 열려요.");
    expect(phoneOpenTarget("시딩", false)).toBe("시딩이 열려요.");
  });
});
