import { afterEach, describe, expect, it, vi } from "vitest";
import { features } from "./features";

const before = Date.parse("2027-01-04T14:59:59Z");
const after = Date.parse("2027-01-04T15:00:00Z");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("날짜로 켜는 스위치", () => {
  const switches = [
    ["NEXT_PUBLIC_SHARE_NO_LOGIN_FROM", features.shareWithoutLogin],
    ["NEXT_PUBLIC_COUNT_FROM", features.counting],
    ["NEXT_PUBLIC_SHORT_LINKS_FROM", features.shortLinks],
    ["NEXT_PUBLIC_PRIVACY_V2_FROM", features.privacyV2Active],
  ] as const;

  it.each(switches)("%s 는 그날 한국 0시부터 켜진다", (name, isOn) => {
    vi.stubEnv(name, "2027-01-05");
    expect(isOn(before)).toBe(false);
    expect(isOn(after)).toBe(true);
  });

  it.each(switches)("%s 가 비었거나 잘못되면 꺼져 있다", (name, isOn) => {
    for (const value of ["", "1", "true", "2027-02-30"]) {
      vi.stubEnv(name, value);
      expect(isOn(after)).toBe(false);
    }
    vi.stubEnv(name, undefined);
    expect(isOn(after)).toBe(false);
  });

  it("스위치끼리, 그리고 로그인 스위치와 따로 움직인다", () => {
    vi.stubEnv("NEXT_PUBLIC_ACCOUNT_PROVIDERS", "");
    vi.stubEnv("NEXT_PUBLIC_COUNT_FROM", "2027-01-05");
    vi.stubEnv("NEXT_PUBLIC_SHARE_NO_LOGIN_FROM", "");
    expect(features.counting(after)).toBe(true);
    expect(features.shareWithoutLogin(after)).toBe(false);
    expect(features.shortLinks(after)).toBe(false);
  });
});

describe("구글 애널리틱스", () => {
  it("G- 형식의 ID와 켜는 날이 둘 다 있어야 켜진다", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_ID", "G-AB12CD34");
    vi.stubEnv("NEXT_PUBLIC_GA_FROM", "2027-01-05");
    expect(features.ga(before)).toBeNull();
    expect(features.ga(after)).toEqual({ id: "G-AB12CD34" });

    vi.stubEnv("NEXT_PUBLIC_GA_FROM", "");
    expect(features.ga(after)).toBeNull();
  });

  it("ID가 G- 형식이 아니면 꺼져 있다", () => {
    vi.stubEnv("NEXT_PUBLIC_GA_FROM", "2027-01-05");
    for (const id of ["", "UA-123-1", "G-", "g-ab12", "G-ab12", "G-AB12<script>", "G-AB 12"]) {
      vi.stubEnv("NEXT_PUBLIC_GA_ID", id);
      expect(features.ga(after)).toBeNull();
    }
  });
});

describe("새 처리방침 시행일", () => {
  it("날짜를 그대로 돌려주고, 없거나 틀리면 null", () => {
    vi.stubEnv("NEXT_PUBLIC_PRIVACY_V2_FROM", " 2027-01-05 ");
    expect(features.privacyV2From()).toBe("2027-01-05");
    vi.stubEnv("NEXT_PUBLIC_PRIVACY_V2_FROM", "다음 주");
    expect(features.privacyV2From()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_PRIVACY_V2_FROM", undefined);
    expect(features.privacyV2From()).toBeNull();
  });
});
