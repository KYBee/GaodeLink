"use client";

import { useEffect, useRef, useState } from "react";
import LoginButton from "@/components/LoginButton";
import { ACCOUNT_LOGIN } from "@/lib/accountClient";
import { rememberLoginReturn } from "@/lib/loginReturn";
import { subscribeSaveLogin } from "@/lib/saveLogin";

/** 담기에 로그인을 받는 설정(NEXT_PUBLIC_SAVE_REQUIRES_LOGIN)을 켰을 때만 쓴다. */
export default function SaveLoginDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [keys, setKeys] = useState<string[]>([]);

  useEffect(
    () =>
      subscribeSaveLogin((asked) => {
        setKeys(asked);
        if (!ref.current?.open) ref.current?.showModal();
      }),
    []
  );

  const start = () =>
    rememberLoginReturn({ then: "save", keys, back: window.location.pathname + window.location.search });

  return (
    <dialog
      ref={ref}
      aria-label="담으려면 로그인해 주세요"
      className="m-auto w-[min(380px,92vw)] rounded-3xl border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-0 text-[color:var(--ink)] backdrop:bg-black/45"
    >
      <div className="flex flex-col items-center gap-4 p-7 text-center">
        <h2 className="text-xl font-black">담으려면 로그인해 주세요</h2>
        <p className="text-sm leading-relaxed text-[color:var(--muted)]">
          로그인하면 고른 장소가 바로 담겨요. 보기와 지도 열기는 로그인 없이 돼요.
        </p>
        {ACCOUNT_LOGIN.providers.map((provider) => (
          <LoginButton key={provider} provider={provider} onStart={start} />
        ))}
        <button
          type="button"
          onClick={() => ref.current?.close()}
          className="min-h-11 rounded-full px-4 text-sm font-bold text-[color:var(--muted)] underline underline-offset-4"
        >
          다음에 할게요
        </button>
      </div>
    </dialog>
  );
}
