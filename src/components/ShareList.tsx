"use client";

import Link from "next/link";
import Sheet, { SHEET_BODY, SHEET_PRIMARY } from "@/components/Sheet";
import { isMobileUserAgent } from "@/lib/amap";
import type { ListContent } from "@/lib/accountClient";
import { copyToClipboard } from "@/lib/clipboard";
import { count } from "@/lib/countClient";
import { sendShareEvent } from "@/lib/ga";
import type { LoginReturn } from "@/lib/loginReturn";

/** 폰의 기본 공유창을 연다. 공유창이 없거나 열지 못했으면 failed */
async function openShareSheet(data: ShareData): Promise<"shared" | "closed" | "failed"> {
  if (typeof navigator.share !== "function" || !isMobileUserAgent(navigator.userAgent)) return "failed";
  try {
    await navigator.share(data);
    return "shared";
  } catch (error) {
    // AbortError: 사용자가 닫음, InvalidStateError: 공유창이 이미 떠 있음
    const name = error instanceof DOMException ? error.name : "";
    return name === "AbortError" || name === "InvalidStateError" ? "closed" : "failed";
  }
}

export type SendResult = "shared" | "closed" | "copied" | "failed";

/** 버튼을 누른 바로 그때 불러야 폰의 공유창이 열린다. 보낸 것만 세고, 공유창을 그냥 닫은 것은 세지 않는다. */
export async function sendList(list: ListContent, url: string): Promise<SendResult> {
  const title = list.name || "내 리스트";
  let result: SendResult = await openShareSheet({ title, text: `${title} (${list.keys.length}곳)`, url });
  if (result === "failed" && (await copyToClipboard(url))) result = "copied";
  if (result === "shared" || result === "copied") {
    count("share");
    sendShareEvent();
  }
  return result;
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

/** 링크를 만드는 사이 폰이 공유창을 막았을 때. 만들어 둔 링크를 한 번 더 눌러 보낸다. */
export function LinkReadySheet({
  list,
  url,
  onClose,
}: {
  list: ListContent;
  url: string;
  onClose: (result: SendResult) => void;
}) {
  return (
    <Sheet title="링크가 준비됐어요" onClose={() => onClose("closed")} closeButton>
      <p className={SHEET_BODY}>담아 둔 {list.keys.length}곳을 링크 하나로 보내요. 받는 사람도 로그인하지 않아도 돼요.</p>
      <button type="button" onClick={async () => onClose(await sendList(list, url))} className={SHEET_PRIMARY}>
        링크 보내기
      </button>
    </Sheet>
  );
}

/** 담으려다가 로그인하고 돌아왔을 때 보던 곳으로 이어 준다. */
export function AfterLoginSheet({
  greeting,
  pending,
  onClose,
}: {
  greeting: string;
  pending: LoginReturn;
  onClose: () => void;
}) {
  return (
    <Sheet title="담았어요" onClose={onClose} closeButton>
      {greeting && <p className={SHEET_BODY}>{greeting}</p>}
      {pending.back && (
        <Link href={pending.back} className={SHEET_PRIMARY}>
          보던 곳으로 돌아가기
        </Link>
      )}
    </Sheet>
  );
}
