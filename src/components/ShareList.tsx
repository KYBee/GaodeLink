"use client";

import Link from "next/link";
import { useState } from "react";
import LoginButton from "@/components/LoginButton";
import { isMobileUserAgent } from "@/lib/amap";
import { ACCOUNT_LOGIN, isInAppBrowser, type ListContent } from "@/lib/accountClient";
import { copyToClipboard } from "@/lib/clipboard";
import { rememberLoginReturn, type LoginReturn } from "@/lib/loginReturn";
import { buildShareUrl } from "@/lib/mylist";

const CARD = "max-w-xl rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-5";
const PILL =
  "inline-flex min-h-11 items-center justify-center rounded-full border-[1.5px] px-4 text-sm font-bold";
const PRIMARY = `${PILL} border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--card)]`;
const OUTLINE = `${PILL} border-[color:var(--ring)]/30`;
const TEXT_BUTTON = "inline-flex min-h-11 items-center text-sm font-bold underline underline-offset-4";

/** 폰의 기본 공유창을 연다. 공유창이 없거나 열지 못했으면 false. 그냥 닫은 것은 실패로 보지 않는다. */
async function openShareSheet(data: ShareData): Promise<boolean> {
  if (typeof navigator.share !== "function" || !isMobileUserAgent(navigator.userAgent)) return false;
  try {
    await navigator.share(data);
    return true;
  } catch (error) {
    // AbortError: 사용자가 닫음, InvalidStateError: 공유창이 이미 떠 있음
    const name = error instanceof DOMException ? error.name : "";
    return name === "AbortError" || name === "InvalidStateError";
  }
}

export const shareUrlOf = ({ name, keys }: ListContent) => buildShareUrl(window.location.origin, keys, name);

/** 누른 바로 그때 불러야 폰의 공유창이 열린다. */
export async function shareList(list: ListContent): Promise<"shared" | "copied" | "failed"> {
  const url = shareUrlOf(list);
  const title = list.name || "내 리스트";
  if (await openShareSheet({ title, text: `${title} (${list.keys.length}곳)`, url })) return "shared";
  return (await copyToClipboard(url)) ? "copied" : "failed";
}

/** 복사가 막힌 브라우저에서 주소를 직접 고를 수 있게 보여 준다. */
export function CopyByHand({ url }: { url: string }) {
  return (
    <div
      role="alert"
      className="max-w-md rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4"
    >
      <p className="text-sm font-bold">링크를 복사하지 못했어요. 아래 주소를 직접 복사해 주세요.</p>
      <textarea
        readOnly
        rows={3}
        aria-label="공유 주소"
        value={url}
        onFocus={(event) => event.currentTarget.select()}
        className="mt-2 w-full resize-none break-all rounded-xl border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--field)] p-3 text-base outline-none focus:border-[color:var(--point-strong)]"
      />
    </div>
  );
}

/** 로그인하지 않은 사람이 공유를 눌렀을 때. */
export function ShareLoginCard({ list, onClose }: { list: ListContent; onClose: () => void }) {
  const [copied, setCopied] = useState<"" | "copied" | "failed">("");
  return (
    <section aria-label="링크를 만들려면 로그인해 주세요" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-black">링크를 만들려면 로그인해 주세요</h2>
      <p className="text-sm leading-relaxed text-[color:var(--muted)]">
        담아 둔 {list.keys.length}곳은 그대로 있고, 로그인하면 계정에도 저장돼요. 링크를 받은 사람은 로그인 없이 볼 수
        있어요.
      </p>
      {ACCOUNT_LOGIN.providers.map((provider) => (
        <LoginButton key={provider} provider={provider} onStart={() => rememberLoginReturn({ then: "share", ...list })} />
      ))}
      <button type="button" onClick={onClose} className={TEXT_BUTTON}>
        다음에 할게요
      </button>
      {/* 앱 안의 화면에서 로그인이 안 되는 사람이 리스트를 잃지 않게 하는 단 하나의 예외 */}
      {isInAppBrowser(navigator.userAgent) && (
        <div className="space-y-2 border-t border-[color:var(--ring)]/12 pt-3">
          <p className="text-sm leading-relaxed text-[color:var(--muted)]">
            여기서 로그인이 안 되면 주소를 복사해 크롬이나 사파리에 붙여 넣으세요. 담아 둔 곳이 그대로 열려요.
          </p>
          <button
            type="button"
            onClick={async () => setCopied((await copyToClipboard(shareUrlOf(list))) ? "copied" : "failed")}
            className={OUTLINE}
          >
            {copied === "copied" ? "주소를 복사했어요" : "크롬이나 사파리에서 이어서 하기"}
          </button>
          {copied === "failed" && <CopyByHand url={shareUrlOf(list)} />}
        </div>
      )}
    </section>
  );
}

const sameContent = (a: ListContent, b: ListContent) =>
  a.name === b.name && a.keys.length === b.keys.length && a.keys.every((key) => b.keys.includes(key));

/** 로그인하고 돌아왔을 때 하던 일을 이어 준다. */
export function AfterLoginCard({
  pending,
  current,
  onClose,
}: {
  pending: LoginReturn;
  current: ListContent;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState("");
  const [failedUrl, setFailedUrl] = useState("");

  if (pending.then === "save") {
    return (
      <section aria-label="담았어요" className={`${CARD} flex flex-wrap items-center gap-x-4 gap-y-1`}>
        <h2 className="text-lg font-black">담았어요</h2>
        {pending.back && (
          <Link href={pending.back} className={TEXT_BUTTON}>
            보던 곳으로 돌아가기
          </Link>
        )}
      </section>
    );
  }

  const share = async (which: string, list: ListContent) => {
    const result = await shareList(list);
    setCopied(result === "copied" ? which : "");
    setFailedUrl(result === "failed" ? shareUrlOf(list) : "");
  };
  const button = (which: string, label: string, list: ListContent, style: string) => (
    <button type="button" onClick={() => share(which, list)} className={style}>
      {copied === which ? "링크 복사됨" : label}
    </button>
  );
  // 계정에 있던 곳이 더해졌으면, 모르고 함께 보내지 않게 고르게 한다.
  const unchanged = sameContent(pending, current);

  return (
    <section aria-label="이제 링크를 보낼 수 있어요" className={`${CARD} space-y-3`}>
      <h2 className="text-lg font-black">이제 링크를 보낼 수 있어요</h2>
      <div className="flex flex-wrap gap-2.5">
        {unchanged ? (
          button("current", "링크로 공유", current, PRIMARY)
        ) : (
          <>
            {button("before", `아까 고른 ${pending.keys.length}곳 보내기`, pending, PRIMARY)}
            {button("current", `지금 리스트 ${current.keys.length}곳 보내기`, current, OUTLINE)}
          </>
        )}
      </div>
      {failedUrl && <CopyByHand url={failedUrl} />}
      <button type="button" onClick={onClose} className={TEXT_BUTTON}>
        닫기
      </button>
    </section>
  );
}
