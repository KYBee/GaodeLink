import { describe, expect, it } from "vitest";
import { readPolicyChanges, readPrivacySettings } from "./privacy";

const on = {
  NEXT_PUBLIC_ACCOUNT_PROVIDERS: "kakao",
  NEXT_PUBLIC_OPERATOR_NAME: "시험",
  NEXT_PUBLIC_PRIVACY_CONTACT: "시험",
};

describe("처리방침에 필요한 값", () => {
  it("로그인이 꺼져 있으면 아무것도 필요 없다", () => {
    expect(readPrivacySettings({ CF_PAGES_BRANCH: "release" }, ["시행 날짜"])).toBeNull();
  });

  it("로그인을 켜고 운영자나 연락처를 빠뜨리면 빌드를 멈춘다", () => {
    expect(readPrivacySettings(on)).toEqual({ operatorName: "시험", contact: "시험" });
    expect(() => readPrivacySettings({ ...on, NEXT_PUBLIC_OPERATOR_NAME: " " })).toThrow("NEXT_PUBLIC_OPERATOR_NAME");
    expect(() => readPrivacySettings({ ...on, NEXT_PUBLIC_PRIVACY_CONTACT: undefined })).toThrow();
  });

  it("초안인 채로는 실제 사이트에서 켤 수 없다", () => {
    expect(() => readPrivacySettings({ ...on, CF_PAGES_BRANCH: "release" }, ["시행 날짜"])).toThrow("시행 날짜");
    expect(readPrivacySettings({ ...on, CF_PAGES_BRANCH: "main" }, ["시행 날짜"])).not.toBeNull();
    expect(readPrivacySettings({ ...on, CF_PAGES_BRANCH: "release" }, [])).not.toBeNull();
  });
});

describe("미리 알리는 바뀜", () => {
  it("날짜를 넣은 것만 이른 순서로 알린다", () => {
    expect(readPolicyChanges(null, null)).toEqual([]);
    expect(readPolicyChanges("2027-01-05", null).map(({ day }) => day)).toEqual(["2027-01-05"]);
    expect(readPolicyChanges("2027-01-05", "2027-01-03").map(({ day }) => day)).toEqual(["2027-01-03", "2027-01-05"]);
  });
});
