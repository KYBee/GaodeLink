import { describe, expect, it } from "vitest";
import { parseLoginReturn } from "./loginReturn";

const NOW = 1_800_000_000_000;
const value = { then: "save", keys: ["dalian/a", "dalian/b"], name: " 대련  여행 ", at: NOW - 1000 };
const read = (change: Record<string, unknown> = {}) => parseLoginReturn(JSON.stringify({ ...value, ...change }), NOW);

describe("로그인하러 가기 전에 하던 일", () => {
  it("고른 장소와 이름을 돌려준다", () => {
    expect(read()).toEqual({ then: "save", keys: ["dalian/a", "dalian/b"], name: "대련 여행", back: "" });
  });

  it("30분이 지났거나 앞날의 기록은 쓰지 않는다", () => {
    expect(read({ at: NOW - 30 * 60 * 1000 })).not.toBeNull();
    expect(read({ at: NOW - 30 * 60 * 1000 - 1 })).toBeNull();
    expect(read({ at: NOW + 1 })).toBeNull();
    expect(read({ at: "어제" })).toBeNull();
  });

  it("깨진 값은 버리고, 틀린 장소는 뺀다", () => {
    for (const raw of ["", "{", "null", "[]", "3"]) expect(parseLoginReturn(raw, NOW)).toBeNull();
    for (const then of ["delete", "share"]) expect(read({ then })).toBeNull();
    expect(read({ keys: ["<b>"] })).toBeNull();
    expect(read({ keys: ["dalian/a", "<b>"] })?.keys).toEqual(["dalian/a"]);
  });

  it("다른 사이트로 나가는 주소로는 돌려보내지 않는다", () => {
    expect(read({ back: "/dalian/food?q=1#a" })?.back).toBe("/dalian/food?q=1#a");
    for (const back of ["//evil.example", "/\\evil.example", "https://evil.example", "javascript:alert(1)", "/\t/evil", "", 3]) {
      expect(read({ back })?.back).toBe("");
    }
  });
});
