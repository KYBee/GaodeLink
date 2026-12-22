import { afterEach, describe, expect, it, vi } from "vitest";
import { callApi, parseAccountRecord, readLoginResult } from "./accountClient";

describe("기기에 적어 둔 로그인 기록", () => {
  it("적은 그대로 읽는다", () => {
    const record = {
      owner: "11111111-2222",
      provider: "kakao" as const,
      version: 3,
      base: { name: "대련", keys: ["dalian/xi-ding"] },
    };
    expect(parseAccountRecord(JSON.stringify(record))).toEqual(record);
    expect(parseAccountRecord(JSON.stringify({ ...record, base: null }))?.base).toBeNull();
  });

  it("깨졌거나 모르는 값이면 로그인하지 않은 것으로 본다", () => {
    for (const raw of ["", null, "{", "null", "[]", '{"owner":""}', '{"owner":"a","provider":"google"}']) {
      expect(parseAccountRecord(raw)).toBeNull();
    }
  });

  it("맞췄던 목록에 섞인 틀린 값은 버린다", () => {
    const raw = '{"owner":"a","provider":"kakao","version":"x","base":{"name":3,"keys":["dalian/a","<b>"]}}';
    expect(parseAccountRecord(raw)).toEqual({
      owner: "a",
      provider: "kakao",
      version: 0,
      base: { name: "", keys: ["dalian/a"] },
    });
  });
});

describe("로그인하고 돌아온 주소", () => {
  it("값마다 안내가 다르다", () => {
    expect(readLoginResult("?login=ok")).toEqual({ signUp: false, signedIn: true, notice: "로그인했어요." });
    expect(readLoginResult("?login=new")).toEqual({ signUp: true, signedIn: false, notice: "" });
    expect(readLoginResult("?login=cancel").notice).toBe("로그인을 취소했어요.");
    expect(readLoginResult("?login=expired").notice).toContain("다시 눌러 주세요");
  });

  it("모르는 값은 무시한다", () => {
    for (const search of ["", "?login=", "?login=toString", "?login=<b>x</b>"]) {
      expect(readLoginResult(search)).toEqual({ signUp: false, signedIn: false, notice: "" });
    }
  });
});

describe("서버 부르기", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("실패한 까닭과 함께 온 리스트를 돌려준다", async () => {
    const list = { name: "", keys: ["dalian/a"], version: 2 };
    vi.stubGlobal("fetch", async () => Response.json({ error: "conflict", list }, { status: 409 }));
    expect(await callApi("PUT", "/api/list", {})).toEqual({ ok: false, error: "conflict", list });
  });

  it("연결이 끊겼거나 서버가 아닌 화면이 오면 offline", async () => {
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("network");
    });
    expect(await callApi("GET", "/api/me")).toEqual({ ok: false, error: "offline" });
    vi.stubGlobal("fetch", async () => new Response("<html>", { status: 200 }));
    expect(await callApi("GET", "/api/me")).toEqual({ ok: false, error: "offline" });
  });
});
