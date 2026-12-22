import { describe, expect, it } from "vitest";
import { parseAccountProviders } from "./account";

describe("로그인 켜고 끄기", () => {
  it("아는 로그인 방법만 남긴다", () => {
    expect(parseAccountProviders("kakao")).toEqual({ providers: ["kakao"], paused: false });
    expect(parseAccountProviders(" google , kakao,kakao")).toEqual({ providers: ["kakao"], paused: false });
    expect(parseAccountProviders("KAKAO")).toEqual({ providers: [], paused: false });
  });

  it("비어 있으면 꺼져 있다", () => {
    expect(parseAccountProviders(undefined)).toEqual({ providers: [], paused: false });
    expect(parseAccountProviders("")).toEqual({ providers: [], paused: false });
  });

  it("paused 가 있으면 새 로그인만 멈춘다", () => {
    expect(parseAccountProviders("paused")).toEqual({ providers: [], paused: true });
    expect(parseAccountProviders("kakao,paused")).toEqual({ providers: [], paused: true });
  });
});
