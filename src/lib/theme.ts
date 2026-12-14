// 화면 모드: 밝게 / 어둡게 두 가지. 아직 고른 적이 없으면 처음엔 폰(브라우저) 설정대로 보인다.
export type ThemeChoice = "light" | "dark";

export const THEME_KEY = "gaodelink:theme";
export const THEME_EVENT = "gaodelink:theme";

export const THEME_LABELS: Record<ThemeChoice, string> = {
  light: "밝은 화면",
  dark: "어두운 화면",
};

/** 저장값이나 data-theme 값을 읽는다. 모르는 값이면 null (고른 적 없음). */
export function parseThemeChoice(value: string | null | undefined): ThemeChoice | null {
  return value === "light" || value === "dark" ? value : null;
}

/** 버튼을 누르면 지금 보이는 모드의 반대로 바꾼다. */
export function nextTheme(current: ThemeChoice): ThemeChoice {
  return current === "dark" ? "light" : "dark";
}
