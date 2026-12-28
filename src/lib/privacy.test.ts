import { describe, expect, it } from "vitest";
import { koreanDateText, privacyVersion, readPrivacySettings } from "./privacy";

const on = {
  NEXT_PUBLIC_ACCOUNT_PROVIDERS: "kakao",
  NEXT_PUBLIC_OPERATOR_NAME: "시험",
  NEXT_PUBLIC_PRIVACY_CONTACT: "시험",
};

describe("처리방침에 필요한 값", () => {
  it("로그인이 꺼져 있어도 처리방침은 있다. 이름·연락처가 비었으면 초안으로 보인다", () => {
    expect(readPrivacySettings({ CF_PAGES_BRANCH: "release" }, ["시행 날짜"])).toEqual({
      operatorName: "",
      contact: "",
      draft: true,
    });
    expect(
      readPrivacySettings({ NEXT_PUBLIC_OPERATOR_NAME: "시험", NEXT_PUBLIC_PRIVACY_CONTACT: "시험" }, [])
    ).toEqual({ operatorName: "시험", contact: "시험", draft: false });
  });

  it("로그인을 켜고 운영자나 연락처를 빠뜨리면 빌드를 멈춘다", () => {
    expect(readPrivacySettings(on, [])).toEqual({ operatorName: "시험", contact: "시험", draft: false });
    expect(() => readPrivacySettings({ ...on, NEXT_PUBLIC_OPERATOR_NAME: " " })).toThrow("NEXT_PUBLIC_OPERATOR_NAME");
    expect(() => readPrivacySettings({ ...on, NEXT_PUBLIC_PRIVACY_CONTACT: undefined })).toThrow();
  });

  it("새 방침 시행일을 넣었으면 로그인이 꺼져 있어도 운영자와 연락처가 있어야 한다", () => {
    expect(() => readPrivacySettings({ NEXT_PUBLIC_PRIVACY_V2_FROM: "2027-01-05" })).toThrow("NEXT_PUBLIC_PRIVACY_CONTACT");
    // 날짜가 아닌 값은 스위치가 꺼진 것과 같다.
    expect(readPrivacySettings({ NEXT_PUBLIC_PRIVACY_V2_FROM: "곧" }, []).draft).toBe(true);
  });

  it("초안인 채로는 실제 사이트에서 켤 수 없다", () => {
    expect(() => readPrivacySettings({ ...on, CF_PAGES_BRANCH: "release" }, ["시행 날짜"])).toThrow("시행 날짜");
    expect(readPrivacySettings({ ...on, CF_PAGES_BRANCH: "main" }, ["시행 날짜"]).draft).toBe(true);
    expect(readPrivacySettings({ ...on, CF_PAGES_BRANCH: "release" }, []).draft).toBe(false);
  });
});

describe("어느 방침을 보일지", () => {
  // 2027-01-05 한국 0시 = 2027-01-04 15:00 UTC
  const lastMoment = Date.parse("2027-01-04T14:59:59.999Z");
  const midnight = Date.parse("2027-01-04T15:00:00Z");

  it("시행일이 없거나 날짜가 아니면 지금 방침만, 예고도 없다", () => {
    for (const value of [null, undefined, "", "2027-02-30", "내일"]) {
      expect(privacyVersion(value, midnight)).toBe("v1");
    }
  });

  it("시행일 전에는 예고, 그날 한국 0시부터는 새 방침", () => {
    expect(privacyVersion("2027-01-05", Date.parse("2026-12-28T03:00:00Z"))).toBe("notice");
    expect(privacyVersion("2027-01-05", lastMoment)).toBe("notice");
    expect(privacyVersion("2027-01-05", midnight)).toBe("v2");
    expect(privacyVersion("2027-01-05", Date.parse("2027-03-01T00:00:00Z"))).toBe("v2");
  });

  it("UTC로는 같은 날이어도 한국 날짜로 가른다", () => {
    // 2027-01-04 16:00 UTC 는 한국 1월 5일 새벽 1시
    expect(privacyVersion("2027-01-05", Date.parse("2027-01-04T16:00:00Z"))).toBe("v2");
    // 2027-01-04 14:00 UTC 는 한국 1월 4일 밤 11시
    expect(privacyVersion("2027-01-05", Date.parse("2027-01-04T14:00:00Z"))).toBe("notice");
  });

  it("날짜를 한국어로 적는다", () => {
    expect(koreanDateText("2027-01-05")).toBe("2027년 1월 5일");
    expect(koreanDateText("2026-12-23")).toBe("2026년 12월 23일");
  });
});
