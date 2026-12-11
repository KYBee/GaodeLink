"use client";

import { useSyncExternalStore } from "react";
import CopyButton from "@/components/CopyButton";
import { AMAP_ANDROID_PACKAGE, AMAP_IOS_APP_STORE_URL } from "@/lib/amap";

const subscribeNothing = () => () => {};
const readSearch = () => window.location.search;
const readSearchOnServer = () => "";

const STORE_LINK =
  "inline-flex min-h-12 items-center justify-center rounded-[14px] border-[1.5px] border-[color:var(--ring)]/30 px-4 text-[15px] font-bold";

export default function AmapAppHelp() {
  const search = useSyncExternalStore(subscribeNothing, readSearch, readSearchOnServer);
  const keyword = (new URLSearchParams(search).get("zh") ?? "").slice(0, 60);

  return (
    <>
      <div className="space-y-3">
        <h1 className="text-[28px] font-black leading-tight tracking-tight">
          고덕지도 앱이 필요해요
        </h1>
        <p className="text-[15px] leading-relaxed text-[color:var(--muted)]">
          고덕지도는 폰 브라우저에서 검색 결과를 보여 주지 않아요. 갤럭시와
          아이폰 모두 고덕지도 앱을 설치한 뒤, 이전 화면에서 다시 ‘지도 열기’를
          눌러 주세요. 앱 언어는 한국어로 바꿀 수 있어요.
        </p>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <a
          className={STORE_LINK}
          href={`https://play.google.com/store/apps/details?id=${AMAP_ANDROID_PACKAGE}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          갤럭시: 구글 플레이
        </a>
        <a className={STORE_LINK} href={AMAP_IOS_APP_STORE_URL} target="_blank" rel="noopener noreferrer">
          아이폰: 앱스토어
        </a>
        <button type="button" className={STORE_LINK} onClick={() => window.history.back()}>
          이전 화면으로
        </button>
      </div>

      {keyword && (
        <div className="space-y-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-5">
          <p className="text-sm font-bold text-[color:var(--muted)]">
            앱이 이미 있는데 안 열렸다면
          </p>
          <p lang="zh-CN" className="zh break-words text-[44px] font-black leading-tight">
            {keyword}
          </p>
          <p className="text-sm leading-relaxed text-[color:var(--muted)]">
            이름을 복사해서 고덕지도 앱 검색창에 붙여넣어 주세요.
          </p>
          <CopyButton label="중국어명 복사" value={keyword} />
        </div>
      )}
    </>
  );
}
