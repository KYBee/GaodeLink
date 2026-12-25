import { describe, expect, it } from "vitest";
import { normalizeKeys } from "./mylist";
import { mergeKeys, mergeName } from "./mylistMerge";

describe("장소 합치기", () => {
  it.each([
    ["처음 로그인하면 서버 순서 뒤에 이 기기 것을 더한다", [], ["b", "x"], ["a", "b"], ["a", "b", "x"]],
    ["이 기기에서 뺀 것은 서버에서도 빠진다", ["a", "b"], ["b"], ["a", "b"], ["b"]],
    ["다른 기기에서 뺀 것은 이 기기에서도 빠진다", ["a", "b"], ["a", "b"], ["b"], ["b"]],
    ["양쪽에서 다르게 담으면 둘 다 남는다", ["a"], ["a", "x"], ["a", "y"], ["a", "y", "x"]],
    ["양쪽에서 같은 곳을 담아도 한 번만 남는다", [], ["x"], ["x"], ["x"]],
    ["양쪽에서 같은 곳을 빼면 빠진다", ["a"], [], [], []],
  ])("%s", (_, base, local, remote, expected) => {
    expect(mergeKeys(base, local, remote)).toEqual(expected);
  });
});

describe("이름 합치기", () => {
  it.each([
    ["처음 로그인하면 계정 이름을 지킨다", null, "기기", "계정", "계정"],
    ["계정에 이름이 없으면 이 기기 이름", null, "기기", "", "기기"],
    ["이 기기에서 바꾸면 이 기기 이름", "예전", "새 이름", "예전", "새 이름"],
    ["이 기기에서 지우면 지워진다", "예전", "", "예전", ""],
    ["다른 기기에서 바꾸면 그 이름", "예전", "예전", "새 이름", "새 이름"],
    ["양쪽에서 바꾸면 지금 맞추는 쪽", "예전", "기기", "계정", "기기"],
  ])("%s", (_, base, local, remote, expected) => {
    expect(mergeName(base, local, remote)).toBe(expected);
  });
});

describe("합친 장소의 옛 키", () => {
  // 계정 동기화는 기준·기기·서버 목록을 모두 normalizeKeys 로 다듬은 뒤 합친다(accountClient, accountSync, server lists).
  const OLD = "shanghai/shanghai-yangs-dumpling";
  const NEW = "shanghai/xiaoyang-shengjian";

  it("이 기기에서 지운 장소가 서버에 옛 키로 남아 있어도 되살아나지 않는다", () => {
    const base = normalizeKeys([OLD, "dalian/xi-ding"]);
    const local = normalizeKeys(["dalian/xi-ding"]);
    const remote = normalizeKeys([OLD, "dalian/xi-ding"]);
    expect(mergeKeys(base, local, remote)).toEqual(["dalian/xi-ding"]);
  });

  it("옛 키와 새 키가 섞여 있어도 한 곳으로 센다", () => {
    expect(mergeKeys(normalizeKeys([]), normalizeKeys([OLD]), normalizeKeys([NEW]))).toEqual([NEW]);
  });
});
