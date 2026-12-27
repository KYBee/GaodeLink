"use client";

import { useState, useSyncExternalStore } from "react";
import Sheet, { SHEET_BODY, SHEET_NOTE, SHEET_OUTLINE, SHEET_PRIMARY } from "@/components/Sheet";
import { CopyByHand } from "@/components/ShareList";
import type { ListContent } from "@/lib/accountClient";
import { buildCarryUrl, inAppName, targetBrowserName } from "@/lib/carry";
import { copyToClipboard } from "@/lib/clipboard";
import { track } from "@/lib/measure";

export const CARRY_LABEL = "사파리·크롬으로 옮기기";

const subscribeNothing = () => () => {};
const readUserAgent = () => navigator.userAgent;
const readNothing = () => "";

type Copied = { ok: boolean; url: string } | null;

/** 보고 있는 리스트를 옮기기 링크로 복사한다. 실패하면 주소를 직접 고를 수 있게 돌려준다. */
async function copyCarryLink(list: ListContent): Promise<{ ok: boolean; url: string }> {
  const url = buildCarryUrl(window.location.origin, list.keys, list.name);
  const ok = await copyToClipboard(url);
  // 옮기기는 공유가 아니라서 공유 숫자에는 넣지 않는다.
  if (ok) track("carry_copy");
  return { ok, url };
}

function pasteHint(browser: string) {
  return `${browser} 주소창에 붙여 넣으세요. 열린 화면에서 ‘이 브라우저에 저장하기’를 누르면 옮겨져요.`;
}

/**
 * 사파리·크롬으로 옮기기. 인스타그램·카카오톡 안의 화면은 사파리·크롬과 저장 공간이 달라서, 담은 곳이 그대로 보이지 않는다.
 * card: 앱 안의 화면에서 위쪽에 크게, link: 보통 브라우저에서 아래쪽에 작게,
 * inline: 로그인 창 안(앱 안에서 로그인이 안 될 때). 창 위에 창을 띄우지 않고 그 자리에 결과를 보인다.
 */
export default function CarryToBrowser({
  list,
  variant,
  received = false,
}: {
  list: ListContent;
  variant: "card" | "link" | "inline";
  received?: boolean;
}) {
  const userAgent = useSyncExternalStore(subscribeNothing, readUserAgent, readNothing);
  const browser = targetBrowserName(userAgent);
  const [copied, setCopied] = useState<Copied>(null);
  const carry = async () => setCopied(await copyCarryLink(list));

  if (variant === "inline") {
    return (
      <div className="space-y-3 border-t border-[color:var(--ring)]/12 pt-4">
        <p className={SHEET_NOTE}>
          {copied?.ok
            ? pasteHint(browser)
            : "여기서 로그인이 안 되면 주소를 복사해 크롬이나 사파리에서 이어서 할 수 있어요."}
        </p>
        <button type="button" onClick={carry} className={SHEET_OUTLINE}>
          {copied?.ok ? "주소를 복사했어요" : "크롬이나 사파리에서 이어서 하기"}
        </button>
        {copied && !copied.ok && <CopyByHand url={copied.url} />}
      </div>
    );
  }

  const app = inAppName(userAgent);
  return (
    <>
      {variant === "card" ? (
        <section
          aria-label={CARRY_LABEL}
          className="space-y-3 rounded-[20px] border-[1.5px] border-[color:var(--point-strong)]/50 bg-[color:var(--card)] p-4 md:max-w-xl"
        >
          <div className="space-y-1">
            <p className="text-[15px] font-bold leading-snug">
              {received
                ? `${app} 안에서 담으면 ${browser}에서는 보이지 않아요`
                : `${app} 안에서 담은 곳은 ${browser}에서 바로 보이지 않아요`}
            </p>
            <p className="text-[13px] leading-relaxed text-[color:var(--muted)]">
              {received
                ? `주소를 복사해 ${browser}에서 열고 담아 두세요.`
                : `주소를 복사해 ${browser}에서 열면 담은 곳이 그대로 옮겨져요.`}
            </p>
          </div>
          <button type="button" onClick={carry} className={`${SHEET_PRIMARY} md:w-auto md:px-6`}>
            {CARRY_LABEL}
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={carry}
          className="inline-flex min-h-11 items-center text-sm font-bold text-[color:var(--muted)] underline underline-offset-4"
        >
          {CARRY_LABEL}
        </button>
      )}
      {copied && (
        <Sheet title={copied.ok ? "복사했어요" : CARRY_LABEL} onClose={() => setCopied(null)} closeButton>
          {copied.ok ? (
            <p className={SHEET_BODY}>{pasteHint(browser)}</p>
          ) : (
            <>
              <CopyByHand url={copied.url} />
              <p className={SHEET_NOTE}>{pasteHint(browser)}</p>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
