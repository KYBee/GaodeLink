import { describe, expect, it } from "vitest";
import { THEME_LABELS, THEME_MODES, parseThemeChoice } from "./theme";

describe("parseThemeChoice", () => {
  it("keeps an explicit light or dark choice", () => {
    expect(parseThemeChoice("light")).toBe("light");
    expect(parseThemeChoice("dark")).toBe("dark");
  });

  it("treats missing or unknown values as following the phone", () => {
    for (const value of [null, undefined, "", "auto", "system", "DARK"]) {
      expect(parseThemeChoice(value)).toBe("system");
    }
  });
});

describe("theme modes", () => {
  it("offers following the phone first, then light, then dark, each with a Korean label", () => {
    expect(THEME_MODES).toEqual(["system", "light", "dark"]);
    expect(THEME_MODES.map((mode) => THEME_LABELS[mode])).toEqual(["폰 설정 따르기", "밝은 화면", "어두운 화면"]);
  });
});
