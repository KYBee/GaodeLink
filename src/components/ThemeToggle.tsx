"use client";

import { useSyncExternalStore } from "react";
import { THEME_EVENT, THEME_KEY, THEME_LABELS, nextTheme, parseThemeChoice, type ThemeChoice } from "@/lib/theme";

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  window.addEventListener(THEME_EVENT, onChange);
  window.addEventListener("storage", onChange);
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onChange);
    media.removeEventListener("change", onChange);
  };
}

// 지금 보이는 모드: 고른 값이 있으면 그것, 없으면 폰 설정.
function readShown(): ThemeChoice {
  const chosen = parseThemeChoice(document.documentElement.dataset.theme);
  if (chosen) return chosen;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyChoice(choice: ThemeChoice) {
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // 저장이 막혀 있어도 이번 화면에서는 바뀐다.
  }
  document.documentElement.dataset.theme = choice;
  window.dispatchEvent(new Event(THEME_EVENT));
}

function ThemeIcon({ dark }: { dark: boolean }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {dark ? (
        <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
      ) : (
        <>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </>
      )}
    </svg>
  );
}

// 화면 모드 버튼: 누를 때마다 밝은 화면 ↔ 어두운 화면. 고른 값은 이 기기에 저장한다.
export default function ThemeToggle() {
  const shown = useSyncExternalStore(subscribe, readShown, () => "light" as ThemeChoice);
  const next = nextTheme(shown);

  return (
    <button
      type="button"
      aria-label={`${THEME_LABELS[next]}으로 바꾸기 (지금: ${THEME_LABELS[shown]})`}
      onClick={() => applyChoice(next)}
      className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ring)]/30 text-[color:var(--ink)] transition hover:border-[color:var(--ring)]/60"
    >
      <ThemeIcon dark={shown === "dark"} />
    </button>
  );
}
