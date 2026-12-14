import { describe, expect, it } from "vitest";
import { THEME_LABELS, nextTheme, parseThemeChoice } from "./theme";

describe("parseThemeChoice", () => {
  it("keeps an explicit light or dark choice", () => {
    expect(parseThemeChoice("light")).toBe("light");
    expect(parseThemeChoice("dark")).toBe("dark");
  });

  it("treats missing or unknown values as not chosen yet", () => {
    for (const value of [null, undefined, "", "auto", "system", "DARK"]) {
      expect(parseThemeChoice(value)).toBeNull();
    }
  });
});

describe("theme toggle", () => {
  it("switches only between light and dark", () => {
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("light");
    expect(Object.keys(THEME_LABELS)).toEqual(["light", "dark"]);
    expect(THEME_LABELS.light).toBe("밝은 화면");
    expect(THEME_LABELS.dark).toBe("어두운 화면");
  });
});
