"use client";

import Link from "next/link";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import Sheet, { SHEET_BODY, SHEET_OUTLINE, SHEET_PRIMARY } from "@/components/Sheet";
import { isMobileUserAgent } from "@/lib/amap";
import type { ListContent } from "@/lib/accountClient";
import { copyToClipboard } from "@/lib/clipboard";
import type { LoginReturn } from "@/lib/loginReturn";
import { track } from "@/lib/measure";
import { buildShareUrl } from "@/lib/mylist";
import { canMakeShortLink, knownShortLink, makeShortLink } from "@/lib/shortLink";

/** shared: 공유창에 넘김(실제로 보냈는지는 알 수 없다), copied: 링크 복사, cancelled: 공유창을 닫음, failed: 복사도 못 함 */
export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

const canOpenShareSheet = () => typeof navigator.share === "function" && isMobileUserAgent(navigator.userAgent);

/**
 * 폰의 기본 공유창을 연다. 공유창이 없거나 열지 못했으면 "unavailable"이고, 그때는 복사로 넘어간다.
 * "blocked"(NotAllowedError)는 누른 뒤 시간이 지나 브라우저가 막은 것이다(아이폰 사파리).
 */
async function openShareSheet(data: ShareData): Promise<"shared" | "cancelled" | "blocked" | "unavailable"> {
  if (!canOpenShareSheet()) return "unavailable";
  try {
    await navigator.share(data);
    return "shared";
  } catch (error) {
    // AbortError: 사용자가 닫음, InvalidStateError: 공유창이 이미 떠 있음. 둘 다 공유한 것도, 복사할 일도 아니다.
    const name = error instanceof DOMException ? error.name : "";
    if (name === "AbortError" || name === "InvalidStateError") return "cancelled";
    return name === "NotAllowedError" ? "blocked" : "unavailable";
  }
}

const shareDataOf = (list: ListContent, url: string): ShareData => {
  const title = list.name || "내 리스트";
  return { title, text: `${title} (${list.keys.length}곳)`, url };
};

/** 공유창에 넘기고, 공유창이 없거나 막혔으면 복사한다. */
async function send(list: ListContent, url: string): Promise<ShareResult> {
  const sheet = await openShareSheet(shareDataOf(list, url));
  if (sheet === "shared" || sheet === "cancelled") return sheet;
  return (await copyToClipboard(url)) ? "copied" : "failed";
}

export const shareUrlOf = ({ name, keys }: ListContent) => buildShareUrl(window.location.origin, keys, name);

/**
 * 누른 바로 그때 불러야 폰의 공유창이 열린다.
 * 짧은 링크를 켰으면 먼저 서버에 짧은 링크를 부탁하고(1.5초까지), 안 되면 긴 링크로 바로 보낸다.
 * 이 탭에서 이미 만든 링크는 기다리지 않는다. 기다린 탓에 공유창이나 복사가 막히면 '링크가 준비됐어요' 창을 띄운다.
 */
export async function shareList(list: ListContent): Promise<ShareResult> {
  const origin = window.location.origin;
  const known = knownShortLink(list, origin);
  // 기다릴 일이 없으면 await 없이 곧장 공유창을 연다(누른 직후여야 열린다).
  const waited = !known && canMakeShortLink(list);
  const short = known ?? (waited ? await makeShortLink(list, origin) : null);
  const url = short ?? shareUrlOf(list);

  const sheet = await openShareSheet(shareDataOf(list, url));
  let result: ShareResult;
  if (sheet === "shared" || sheet === "cancelled") result = sheet;
  else if (waited && sheet === "blocked") result = await askToSendAgain(list, url);
  else if (await copyToClipboard(url)) result = "copied";
  // 기다린 뒤 짧은 링크 복사가 막혔으면 준비됨 창에서 한 번 더 누르게 한다.
  // 긴 링크였으면 지금처럼 실패를 돌려주어 화면이 주소를 직접 고르게 보여 준다.
  else result = waited && short ? await askToSendAgain(list, url) : "failed";

  // 공유창에 넘겼거나 복사했을 때만 센다. 닫음·실패는 세지 않는다. 준비됨 창에서 보낸 것도 여기서 한 번만 센다.
  if (result === "shared" || result === "copied") track("share", { method: result === "shared" ? "sheet" : "copy" });
  return result;
}

/** '링크가 준비됐어요' 창을 띄우고, 사용자가 보내거나 복사하거나 닫을 때까지 기다린다. */
function askToSendAgain(list: ListContent, url: string): Promise<ShareResult> {
  return new Promise((resolve) => {
    const holder = document.createElement("div");
    document.body.appendChild(holder);
    const root = createRoot(holder);
    let done = false;
    const finish = (result: ShareResult) => {
      if (done) return;
      done = true;
      resolve(result);
      // 이 창의 버튼을 누르는 중에 부르므로, 누르기가 끝난 뒤에 지운다.
      setTimeout(() => {
        root.unmount();
        holder.remove();
      });
    };
    root.render(<LinkReadySheet list={list} url={url} onDone={finish} />);
  });
}

/** 링크를 만드는 사이 폰이 공유창을 막았을 때. 만들어 둔 링크를 한 번 더 눌러 보낸다. */
export function LinkReadySheet({
  list,
  url,
  onDone,
}: {
  list: ListContent;
  url: string;
  onDone: (result: ShareResult) => void;
}) {
  const [failedUrl, setFailedUrl] = useState("");
  // PC처럼 공유창이 없는 곳에서는 '보내기'도 복사라서 '링크 복사'만 둔다.
  const [shareable] = useState(canOpenShareSheet);

  const after = (result: ShareResult) => {
    // 공유창을 닫았으면 이 창을 그대로 두어 다시 누를 수 있게 한다.
    if (result === "cancelled") return;
    if (result === "failed") setFailedUrl(url);
    else onDone(result);
  };

  return (
    <Sheet title="링크가 준비됐어요" onClose={() => onDone(failedUrl ? "failed" : "cancelled")} closeButton>
      <p className={SHEET_BODY}>
        {list.keys.length}곳을 담은 링크예요. 한 번 더 눌러 {shareable ? "보내" : "복사해"} 주세요.
      </p>
      <div className="space-y-2.5">
        {shareable && (
          <button type="button" onClick={async () => after(await send(list, url))} className={SHEET_PRIMARY}>
            보내기
          </button>
        )}
        <button
          type="button"
          onClick={async () => after((await copyToClipboard(url)) ? "copied" : "failed")}
          className={shareable ? SHEET_OUTLINE : SHEET_PRIMARY}
        >
          링크 복사
        </button>
      </div>
      {failedUrl && <CopyByHand url={failedUrl} />}
    </Sheet>
  );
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

const sameContent = (a: ListContent, b: ListContent) =>
  a.name === b.name && a.keys.length === b.keys.length && a.keys.every((key) => b.keys.includes(key));

/** 로그인하고 돌아왔을 때 하던 일을 이어 준다. 폰의 공유창은 직접 눌러야 열려서 한 번 더 누르게 한다. */
export function AfterLoginSheet({
  greeting,
  pending,
  current,
  onClose,
}: {
  greeting: string;
  pending: LoginReturn;
  current: ListContent;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState("");
  const [failedUrl, setFailedUrl] = useState("");

  if (pending.then === "save") {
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

  const share = async (which: string, list: ListContent) => {
    const result = await shareList(list);
    if (result === "shared") {
      onClose();
      return;
    }
    // 공유창을 닫았으면 이 창을 그대로 두어 다시 누를 수 있게 한다.
    if (result === "cancelled") return;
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
    <Sheet title="이제 링크를 보낼 수 있어요" onClose={onClose} closeButton>
      {greeting && <p className={SHEET_BODY}>{greeting}</p>}
      <div className="space-y-2.5">
        {unchanged ? (
          button("current", "링크로 공유", current, SHEET_PRIMARY)
        ) : (
          <>
            {button("before", `아까 고른 ${pending.keys.length}곳 보내기`, pending, SHEET_PRIMARY)}
            {button("current", `지금 리스트 ${current.keys.length}곳 보내기`, current, SHEET_OUTLINE)}
          </>
        )}
      </div>
      {failedUrl && <CopyByHand url={failedUrl} />}
    </Sheet>
  );
}
