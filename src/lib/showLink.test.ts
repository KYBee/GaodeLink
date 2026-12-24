import { describe, expect, it } from "vitest";
import { showPath } from "./showLink";

describe("showPath", () => {
  it("carries the Chinese name and Korean name like before", () => {
    expect(showPath({ name_zh: "豫园", name_ko: "예원" })).toBe("/show?zh=%E8%B1%AB%E5%9B%AD&ko=%EC%98%88%EC%9B%90");
  });

  it("adds the address when the place has one", () => {
    const url = new URL(showPath({ name_zh: "外婆家", name_ko: "와이포지아", address_zh: "上海市静安区西藏北路166号" }), "https://x.test");
    expect(url.searchParams.get("addr")).toBe("上海市静安区西藏北路166号");
  });

  it("marks a brand card so the screen asks to pick a branch first", () => {
    const url = new URL(showPath({ name_zh: "喜茶", name_ko: "헤이티" }, true), "https://x.test");
    expect(url.searchParams.get("chain")).toBe("1");
  });
});
