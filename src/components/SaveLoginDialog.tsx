"use client";

import { useEffect, useState } from "react";
import LoginButton from "@/components/LoginButton";
import Sheet, { SHEET_BODY, SHEET_TEXT_BUTTON } from "@/components/Sheet";
import { ACCOUNT_LOGIN } from "@/lib/accountClient";
import { rememberLoginReturn } from "@/lib/loginReturn";
import { subscribeSaveLogin } from "@/lib/saveLogin";

/** 담기에 로그인을 받는 설정(NEXT_PUBLIC_SAVE_REQUIRES_LOGIN)을 켰을 때만 쓴다. */
export default function SaveLoginDialog() {
  const [keys, setKeys] = useState<string[] | null>(null);
  useEffect(() => subscribeSaveLogin(setKeys), []);
  if (!keys) return null;

  const start = () =>
    rememberLoginReturn({ then: "save", keys, back: window.location.pathname + window.location.search });
  const close = () => setKeys(null);

  return (
    <Sheet title="로그인하고 담기" onClose={close}>
      <p className={SHEET_BODY}>로그인하면 고른 장소가 바로 담겨요. 보기와 지도 열기는 로그인 없이 돼요.</p>
      <div className="space-y-1.5">
        {ACCOUNT_LOGIN.providers.map((provider) => (
          <LoginButton key={provider} provider={provider} onStart={start} />
        ))}
        <button type="button" onClick={close} className={SHEET_TEXT_BUTTON}>
          다음에 할게요
        </button>
      </div>
    </Sheet>
  );
}
