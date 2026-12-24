"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** 창 안의 버튼. 카카오 버튼과 나란히 놓여도 어색하지 않게 폭, 높이, 모서리를 맞춘다. */
const WIDE = "inline-flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-[15px] font-bold disabled:opacity-40";
export const SHEET_PRIMARY = `${WIDE} bg-[color:var(--ink)] text-[color:var(--card)]`;
export const SHEET_OUTLINE = `${WIDE} border-[1.5px] border-[color:var(--ring)]/30`;
export const SHEET_TEXT_BUTTON =
  "inline-flex min-h-11 w-full items-center justify-center text-sm font-bold text-[color:var(--muted)]";
export const SHEET_BODY = "text-[15px] leading-relaxed text-[color:var(--muted)]";
export const SHEET_NOTE = "text-[13px] leading-relaxed text-[color:var(--muted)]";

interface SheetProps {
  /** 읽기 프로그램이 읽는 창 이름. 화면의 제목과 다를 때만 넣는다. */
  label?: string;
  title: string;
  onClose: () => void;
  /** 오른쪽 위에 닫기 버튼을 둔다. 창 안에 "다음에 할게요"가 있으면 두지 않는다. */
  closeButton?: boolean;
  /** 바깥을 눌러도 닫히지 않는다. 실수로 닫으면 안 되는 창에 쓴다. */
  stay?: boolean;
  /** 요청이 끝날 때까지 어떤 방법으로도 닫히지 않는다. */
  locked?: boolean;
  children: ReactNode;
}

/** 폰에서는 아래에서 올라오고 PC에서는 가운데 뜨는 창. 띄울 때 그리고, 닫을 때 지운다. */
export default function Sheet({ label, title, onClose, closeButton, stay, locked, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    // 첫 버튼이 눌린 것처럼 테두리가 생기지 않게 창 자체에 초점을 둔다.
    dialog.focus();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={label ?? title}
      onClose={() => {
        // Esc 와 안드로이드의 뒤로 가기는 창이 이미 닫힌 뒤에 알려 준다.
        if (ref.current?.open) return;
        if (locked) ref.current?.showModal();
        else onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current && !stay && !locked) onClose();
      }}
      className="sheet mx-0 break-keep mb-0 mt-auto max-h-[90dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[28px] border-t border-[color:var(--ring)]/12 bg-[color:var(--card)] p-0 text-[color:var(--ink)] outline-none backdrop:bg-black/45 md:m-auto md:w-[min(400px,92vw)] md:rounded-3xl md:border"
    >
      <div className="space-y-5 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-7 md:p-7">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-[22px] font-black leading-snug tracking-tight">{title}</h2>
          {closeButton && (
            <button
              type="button"
              aria-label="닫기"
              disabled={locked}
              onClick={onClose}
              className="-mr-2.5 -mt-1.5 flex size-11 shrink-0 items-center justify-center rounded-full"
            >
              <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>
        {children}
      </div>
    </dialog>
  );
}
