"use client";

import Link from "next/link";
import { useState } from "react";
import LoginButton from "@/components/LoginButton";
import Sheet, { SHEET_BODY, SHEET_NOTE, SHEET_OUTLINE, SHEET_TEXT_BUTTON } from "@/components/Sheet";
import { CopyByHand, shareUrlOf } from "@/components/ShareList";
import type { LoginAsk } from "@/components/useAccount";
import { ACCOUNT_LOGIN, isInAppBrowser, type ListContent } from "@/lib/accountClient";
import { copyToClipboard } from "@/lib/clipboard";
import { features } from "@/lib/features";
import { rememberLoginReturn, takeLoginReturn } from "@/lib/loginReturn";

export function PrivacyLink({ newTab }: { newTab?: boolean }) {
  return (
    <Link
      href="/privacy"
      {...(newTab ? { target: "_blank", rel: "noopener" } : {})}
      className="font-bold underline underline-offset-4"
    >
      개인정보 처리방침
    </Link>
  );
}

function wordsFor(ask: LoginAsk, count: number): { title: string; body: string } {
  switch (ask) {
    case "share":
      return {
        title: "로그인하고 링크로 공유하기",
        body: `담아 둔 ${count}곳을 링크 하나로 보내요. 받는 사람은 로그인하지 않아도 볼 수 있어요.`,
      };
    case "expired":
      return {
        title: "한 번만 다시 로그인해 주세요",
        body: "로그인 시간이 지났거나 다른 브라우저로 돌아왔어요. 담아 둔 리스트는 처음 열었던 곳에 그대로 있어요.",
      };
    case "error":
      return {
        title: "로그인하지 못했어요",
        body: "잠시 뒤 다시 눌러 주세요. 담아 둔 리스트는 이 기기에 그대로 있어요.",
      };
    case "blocked":
      return {
        title: "로그인이 유지되지 않았어요",
        body: "이 화면에는 로그인 정보가 저장되지 않아요. 크롬이나 사파리에서 열어 다시 로그인해 주세요.",
      };
    default:
      return {
        title: "로그인하고 리스트 저장하기",
        body: "폰을 바꾸거나 PC에서 열어도 담아 둔 곳이 그대로 보여요.",
      };
  }
}

/** 로그인이 필요하거나 다시 해야 할 때 띄우는 창. 왜 필요한지 한 문장과 카카오 버튼만 둔다. */
export default function LoginSheet({ ask: asked, list, onClose }: { ask: LoginAsk; list: ListContent; onClose: () => void }) {
  const [copied, setCopied] = useState<"" | "copied" | "failed">("");
  // 로그인 없는 공유를 켜면 공유 때문에 로그인을 받지 않는다. 로그인은 여러 기기에서 리스트를 맞추는 데만 쓴다.
  const ask = asked === "share" && features.shareWithoutLogin() ? "save" : asked;
  const { title, body } = wordsFor(ask, list.keys.length);
  const start = () => {
    if (ask === "share") rememberLoginReturn({ then: "share", ...list });
    // 계정 칸에서 누르면 하던 일이 없다. 예전에 적어 둔 것이 튀어나오지 않게 지운다. 다시 로그인할 때는 남긴다.
    if (ask === "save") takeLoginReturn();
  };
  const canCarry = list.keys.length > 0 && (ask === "blocked" || isInAppBrowser(navigator.userAgent));

  return (
    <Sheet title={title} onClose={onClose}>
      <p className={SHEET_BODY}>{body}</p>
      <div className="space-y-1.5">
        {ask !== "blocked" &&
          ACCOUNT_LOGIN.providers.map((provider) => <LoginButton key={provider} provider={provider} onStart={start} />)}
        <button type="button" onClick={onClose} className={SHEET_TEXT_BUTTON}>
          {ask === "blocked" ? "닫기" : "다음에 할게요"}
        </button>
      </div>
      {/* 앱 안의 화면에서 로그인이 안 되는 사람이 리스트를 잃지 않게 하는 단 하나의 예외 */}
      {canCarry && (
        <div className="space-y-3 border-t border-[color:var(--ring)]/12 pt-4">
          <p className={SHEET_NOTE}>
            {copied === "copied"
              ? "크롬이나 사파리 주소창에 붙여 넣으면 담아 둔 곳이 그대로 열려요."
              : "여기서 로그인이 안 되면 주소를 복사해 크롬이나 사파리에서 이어서 할 수 있어요."}
          </p>
          <button
            type="button"
            onClick={async () => setCopied((await copyToClipboard(shareUrlOf(list))) ? "copied" : "failed")}
            className={SHEET_OUTLINE}
          >
            {copied === "copied" ? "주소를 복사했어요" : "크롬이나 사파리에서 이어서 하기"}
          </button>
          {copied === "failed" && <CopyByHand url={shareUrlOf(list)} />}
        </div>
      )}
      {!canCarry && ask !== "blocked" && isInAppBrowser(navigator.userAgent) && (
        <p className={SHEET_NOTE}>
          인스타그램·카카오톡 같은 앱 안에서는 로그인이 안 될 수 있어요. 오른쪽 위 메뉴에서 ‘브라우저로 열기’를 누른 뒤 다시 해
          주세요.
        </p>
      )}
      <p className={SHEET_NOTE}>
        이름과 이메일은 받지 않아요. <PrivacyLink />
      </p>
    </Sheet>
  );
}
