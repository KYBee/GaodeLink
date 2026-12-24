"use client";

import { useSyncExternalStore } from "react";
import CopyButton from "@/components/CopyButton";
import { AMAP_ANDROID_PACKAGE, AMAP_IOS_APP_STORE_URL } from "@/lib/amap";
import { isInAppBrowser } from "@/lib/accountClient";
import { goBackOr } from "@/lib/goBack";

const subscribeNothing = () => () => {};
const readSearch = () => window.location.search;
const readSearchOnServer = () => "";
const readUserAgent = () => navigator.userAgent;

const STORE_LINK =
  "inline-flex min-h-12 items-center justify-center rounded-[14px] border-[1.5px] border-[color:var(--ring)]/30 px-4 text-[15px] font-bold";

export default function AmapAppHelp() {
  const search = useSyncExternalStore(subscribeNothing, readSearch, readSearchOnServer);
  const keyword = (new URLSearchParams(search).get("zh") ?? "").slice(0, 60);

  const userAgent = useSyncExternalStore(subscribeNothing, readUserAgent, readSearchOnServer);
  const inApp = isInAppBrowser(userAgent);
  const isIos = /iPhone|iPad|iPod/.test(userAgent);
  const stores = [
    { key: "android", label: "갤럭시: 구글 플레이", href: `https://play.google.com/store/apps/details?id=${AMAP_ANDROID_PACKAGE}` },
    { key: "ios", label: "아이폰: 앱스토어", href: AMAP_IOS_APP_STORE_URL },
  ];
  // 아이폰이면 앱스토어를 앞에 둔다.
  if (isIos) stores.reverse();

  return (
    <>
      <div className="space-y-3">
        <h1 className="text-[28px] font-black leading-tight tracking-tight">
          고덕지도가 열리지 않았어요
        </h1>
        <p className="text-[15px] leading-relaxed text-[color:var(--muted)]">
          폰에 고덕지도 앱이 없거나, 앱으로 넘어가는 게 막혔을 수 있어요.
        </p>
        {inApp && (
          <p className="rounded-2xl bg-[color:var(--tag-bg)] px-4 py-3 text-sm leading-relaxed">
            인스타그램·카카오톡 같은 앱 안에서 열면 고덕지도로 넘어가지 못할 때가 많아요. 오른쪽 위 메뉴에서
            ‘브라우저로 열기’를 누른 뒤 다시 ‘지도 열기’를 눌러 주세요.
          </p>
        )}
      </div>

      {keyword && (
        <div className="space-y-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-5">
          <p className="text-sm font-bold">앱이 이미 있다면</p>
          <p lang="zh-CN" className="zh break-words text-[44px] font-black leading-tight">
            {keyword}
          </p>
          <p className="text-sm leading-relaxed text-[color:var(--muted)]">
            이름을 복사해서 고덕지도 앱 검색창에 붙여넣어 주세요.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <CopyButton label="중국어명 복사" value={keyword} />
            <button type="button" className={STORE_LINK} onClick={() => goBackOr("/")}>
              이전 화면에서 다시 열기
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-5">
        <p className="text-sm font-bold">앱이 없다면</p>
        <p className="text-sm leading-relaxed text-[color:var(--muted)]">
          고덕지도는 폰 브라우저에서 검색 결과를 보여 주지 않아요. 앱을 설치한 뒤 이전 화면에서 다시 ‘지도
          열기’를 눌러 주세요. 앱 언어는 한국어로 바꿀 수 있어요.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          {stores.map((store) => (
            <a key={store.key} className={STORE_LINK} href={store.href} target="_blank" rel="noopener noreferrer">
              {store.label}
            </a>
          ))}
          {!keyword && (
            <button type="button" className={STORE_LINK} onClick={() => goBackOr("/")}>
              이전 화면으로
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-5 text-sm leading-relaxed">
        <p className="font-bold">앱이 열렸는데 휴대폰 번호를 넣으라고 하면</p>
        <p className="text-[color:var(--muted)]">
          로그인 창을 닫고 고덕링크로 돌아와 ‘지도 열기’를 한 번 더 눌러 주세요. 로그인하지 않아도
          검색과 길찾기는 돼요.
        </p>
      </div>
    </>
  );
}
