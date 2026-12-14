"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { THEME_EVENT, THEME_KEY, THEME_LABELS, THEME_MODES, parseThemeChoice, type ThemeChoice } from "@/lib/theme";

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

function readChoice(): ThemeChoice {
  return parseThemeChoice(document.documentElement.dataset.theme);
}

function readSystemDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function applyChoice(choice: ThemeChoice) {
  const root = document.documentElement;
  try {
    if (choice === "system") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // 저장이 막혀 있어도 이번 화면에서는 바뀐다.
  }
  if (choice === "system") delete root.dataset.theme;
  else root.dataset.theme = choice;
  window.dispatchEvent(new Event(THEME_EVENT));
}

function ThemeIcon({ choice, dark }: { choice: ThemeChoice; dark: boolean }) {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {choice === "system" ? (
        // 반쪽 채운 원: 폰 설정을 따라감
        <>
          <circle cx="12" cy="12" r="8" />
          <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" />
        </>
      ) : dark ? (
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

// 화면 모드: 폰 설정 따르기(기본) / 밝게 / 어둡게. 고른 값은 이 기기에 저장하고, '폰 설정 따르기'를 고르면 저장을 지운다.
export default function ThemeToggle() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system" as ThemeChoice);
  const systemDark = useSyncExternalStore(subscribe, readSystemDark, () => false);
  const dark = choice === "dark" || (choice === "system" && systemDark);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`화면 모드 고르기 (지금: ${THEME_LABELS[choice]})`}
        onClick={() => setOpen((value) => !value)}
        className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ring)]/30 text-[color:var(--ink)] transition hover:border-[color:var(--ring)]/60"
      >
        <ThemeIcon choice={choice} dark={dark} />
      </button>
      {open && (
        <div
          id={menuId}
          role="radiogroup"
          aria-label="화면 모드"
          className="absolute right-0 top-[calc(100%+8px)] z-40 w-48 rounded-2xl border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
        >
          {THEME_MODES.map((mode) => {
            const checked = mode === choice;
            return (
              <button
                key={mode}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => {
                  applyChoice(mode);
                  setOpen(false);
                }}
                className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-[15px] font-bold transition hover:bg-[color:var(--tag-bg)] ${
                  checked ? "text-[color:var(--accent-text)]" : "text-[color:var(--ink)]"
                }`}
              >
                {THEME_LABELS[mode]}
                {checked && (
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12.5l4.5 4.5L19 7.5" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
