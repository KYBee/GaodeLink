// 화면 모드. 'system'은 폰(브라우저) 설정을 따른다는 뜻이고 저장하지 않는다.
export type ThemeChoice = "system" | "light" | "dark";

export const THEME_KEY = "gaodelink:theme";
export const THEME_EVENT = "gaodelink:theme";
export const THEME_MODES: ThemeChoice[] = ["system", "light", "dark"];

export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "폰 설정 따르기",
  light: "밝은 화면",
  dark: "어두운 화면",
};

/** 저장값이나 data-theme 값을 읽는다. 모르는 값은 '폰 설정 따르기'로 본다. */
export function parseThemeChoice(value: string | null | undefined): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system";
}
