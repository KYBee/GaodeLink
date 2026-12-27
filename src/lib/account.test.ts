import { describe, expect, it } from "vitest";
import { needsLoginToSave, parseAccountProviders } from "./account";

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

describe("담기 전에 로그인을 받나", () => {
  const state = { providers: ["kakao"], saveRequiresLogin: false, hasAccount: false };

  it("설정을 켰을 때만 받는다", () => {
    expect(needsLoginToSave(state)).toBe(false);
    expect(needsLoginToSave({ ...state, saveRequiresLogin: true })).toBe(true);
  });

  it("로그인한 적이 있거나 로그인할 방법이 없으면 막지 않는다", () => {
    expect(needsLoginToSave({ ...state, saveRequiresLogin: true, hasAccount: true })).toBe(false);
    for (const value of ["", "paused", undefined]) {
      const { providers } = parseAccountProviders(value);
      expect(needsLoginToSave({ providers, saveRequiresLogin: true, hasAccount: false })).toBe(false);
    }
  });
});
