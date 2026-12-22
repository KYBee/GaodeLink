import { describe, expect, it } from "vitest";
import { needsLogin, parseAccountProviders } from "./account";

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

describe("언제 로그인을 받나", () => {
  const state = { providers: ["kakao"], saveRequiresLogin: false, hasAccount: false };

  it("공유 링크를 만들 때만 받는다", () => {
    expect(needsLogin("share", state)).toBe(true);
    expect(needsLogin("save", state)).toBe(false);
  });

  it("설정을 켜면 담을 때도 받는다", () => {
    expect(needsLogin("share", { ...state, saveRequiresLogin: true })).toBe(true);
    expect(needsLogin("save", { ...state, saveRequiresLogin: true })).toBe(true);
  });

  it("로그인한 적이 있거나 로그인할 방법이 없으면 막지 않는다", () => {
    for (const saveRequiresLogin of [true, false]) {
      for (const action of ["share", "save"] as const) {
        expect(needsLogin(action, { ...state, saveRequiresLogin, hasAccount: true })).toBe(false);
        for (const value of ["", "paused", undefined]) {
          const { providers } = parseAccountProviders(value);
          expect(needsLogin(action, { providers, saveRequiresLogin, hasAccount: false })).toBe(false);
        }
      }
    }
  });
});
