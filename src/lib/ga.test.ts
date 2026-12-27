import { afterEach, describe, expect, it, vi } from "vitest";
import { pageForGa } from "./ga";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function idWith(id: string, from: string): Promise<string> {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_GA_ID", id);
  vi.stubEnv("NEXT_PUBLIC_GA_FROM", from);
  return (await import("./ga")).GA_ID;
}

describe("구글 애널리틱스", () => {
  it("측정 ID와 켜는 날이 둘 다 맞을 때만 켤 수 있다", async () => {
    expect(await idWith("G-ABC123", "2027-01-05")).toBe("G-ABC123");
    expect(await idWith("G-ABC123", "")).toBe("");
    expect(await idWith("", "2027-01-05")).toBe("");
    expect(await idWith("UA-1234-1", "2027-01-05")).toBe("");
    expect(await idWith('G-1"><script>', "2027-01-05")).toBe("");
  });

  it("리스트, 검색어, 로그인 결과는 주소에서 떼고 광고 표시만 남긴다", () => {
    const site = "https://gaodelink.pages.dev";
    expect(pageForGa(`${site}/search?q=%EC%96%91&utm_source=instagram&utm_campaign=a`)).toBe(
      `${site}/search?utm_source=instagram&utm_campaign=a`
    );
    expect(pageForGa(`${site}/list?login=ok#x`)).toBe(`${site}/list`);
    expect(pageForGa(`${site}/list?p=dalian/a&n=x`)).toBeNull();
    expect(pageForGa(`${site}/stats`)).toBeNull();
  });
});
