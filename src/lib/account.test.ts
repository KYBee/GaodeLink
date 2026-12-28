import { afterEach, describe, expect, it, vi } from "vitest";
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
  const state = { providers: ["kakao"], saveRequiresLogin: false, hasAccount: false, shareWithoutLogin: false };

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
          for (const shareWithoutLogin of [true, false]) {
            expect(needsLogin(action, { providers, saveRequiresLogin, hasAccount: false, shareWithoutLogin })).toBe(false);
          }
        }
      }
    }
  });

  it("로그인 없는 공유를 켜면 공유에는 받지 않고, 담기는 설정대로 받는다", () => {
    const open = { ...state, shareWithoutLogin: true };
    expect(needsLogin("share", open)).toBe(false);
    expect(needsLogin("save", open)).toBe(false);
    expect(needsLogin("share", { ...open, saveRequiresLogin: true })).toBe(false);
    expect(needsLogin("save", { ...open, saveRequiresLogin: true })).toBe(true);
  });
});

describe("화면이 쓰는 공유 문", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("로그인을 켠 빌드에서 켜는 날 전에는 로그인을 받고, 그날부터는 받지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_ACCOUNT_PROVIDERS", "kakao");
    vi.resetModules();
    const { mustLogIn } = await import("./accountClient");
    for (const value of ["", "2999-01-01", "내일"]) {
      vi.stubEnv("NEXT_PUBLIC_SHARE_NO_LOGIN_FROM", value);
      expect(mustLogIn("share")).toBe(true);
    }
    vi.stubEnv("NEXT_PUBLIC_SHARE_NO_LOGIN_FROM", "2000-01-01");
    expect(mustLogIn("share")).toBe(false);
    expect(mustLogIn("save")).toBe(false);
  });

  it("로그인을 끈 빌드에서는 스위치와 상관없이 막지 않는다", async () => {
    vi.stubEnv("NEXT_PUBLIC_ACCOUNT_PROVIDERS", "");
    vi.resetModules();
    const { mustLogIn } = await import("./accountClient");
    for (const value of ["", "2000-01-01"]) {
      vi.stubEnv("NEXT_PUBLIC_SHARE_NO_LOGIN_FROM", value);
      expect(mustLogIn("share")).toBe(false);
    }
  });
});
