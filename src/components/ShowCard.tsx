"use client";

import { useSyncExternalStore } from "react";
import { goBackOr } from "@/lib/goBack";
import { bigHanziSize } from "@/lib/phrases";

const subscribeNothing = () => () => {};
const readSearch = () => window.location.search;
const readSearchOnServer = () => "";

// 느린 망에서는 큰 스크립트가 오기 전까지 이름 칸이 비어 있다. 이 짧은 스크립트가 HTML을 읽는 즉시 주소의 이름을 채운다.
// 화면을 그린 뒤에는 React가 같은 값으로 다시 그린다.
const ZH_CLASS = "zh break-all font-black leading-[1.05]";
// bigHanziSize 와 같은 기준(2·4·7글자)으로 글자 크기도 미리 맞춘다.
const SIZE_BY_LENGTH = [2, 4, 7, 8].map((length) => bigHanziSize("字".repeat(length)));
const PREFILL = `(function(){try{var q=new URLSearchParams(location.search);var z=(q.get("zh")||"").slice(0,40);var k=(q.get("ko")||"").slice(0,60);var s=${JSON.stringify(SIZE_BY_LENGTH)};var e=document.getElementById("show-zh");if(z){var n=Array.from(z).length;e.textContent=z;e.className=${JSON.stringify(ZH_CLASS)}+" "+(n<=2?s[0]:n<=4?s[1]:n<=7?s[2]:s[3]);}if(k)document.getElementById("show-ko").textContent=": "+k;var a=(q.get("addr")||"").slice(0,120);if(a)document.getElementById("show-addr").textContent=a;if(q.get("chain")==="1")document.getElementById("show-chain").hidden=false;}catch(x){}})();`;

// 남에게 내미는 화면이라 야간 모드와 상관없이 항상 흰 바탕에 검은 글자로 둔다.
export default function ShowCard() {
  const search = useSyncExternalStore(subscribeNothing, readSearch, readSearchOnServer);
  const params = new URLSearchParams(search);
  const zh = (params.get("zh") ?? "").slice(0, 40);
  const ko = (params.get("ko") ?? "").slice(0, 60);
  const addr = (params.get("addr") ?? "").slice(0, 120);
  const chain = params.get("chain") === "1";
  const size = bigHanziSize(zh);

  return (
    <main className="flex min-h-screen flex-col justify-between bg-white px-5 pb-8 pt-4 text-black" style={{ background: "#ffffff", color: "#000000" }}>
      <div className="flex justify-end">
        <button
          type="button"
          aria-label="닫기"
          onClick={() => goBackOr("/")}
          className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-black"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="flex flex-col items-center gap-5 text-center">
        <p className="rounded-full bg-black px-4 py-1.5 text-[15px] font-bold text-white">기사님께 보여 주기</p>
        <p lang="zh-CN" className="zh text-3xl font-bold">请带我去这里</p>
        <p id="show-zh" lang="zh-CN" className={`${ZH_CLASS} ${size}`} suppressHydrationWarning>
          {zh || "　"}
        </p>
        {/* 주소가 없으면(체인 대표 카드, 아직 못 찾은 곳) 빈 칸이라 보이지 않는다. */}
        <p
          id="show-addr"
          lang="zh-CN"
          className="zh max-w-xl break-all text-2xl font-bold leading-snug empty:hidden sm:text-3xl"
          suppressHydrationWarning
        >
          {addr}
        </p>
        <p className="text-xl font-bold leading-snug">
          여기로 가 주세요<span id="show-ko" suppressHydrationWarning>{ko && `: ${ko}`}</span>
        </p>
        <script dangerouslySetInnerHTML={{ __html: PREFILL }} />
      </div>
      <div className="space-y-3 text-center">
        {/* 브랜드 카드에서 열었을 때만. 기사님이 아니라 여행자에게 하는 말이라 한국어로만 적는다. */}
        <p
          id="show-chain"
          hidden={!chain}
          suppressHydrationWarning
          className="mx-auto max-w-md rounded-2xl bg-neutral-100 px-4 py-3 text-sm font-bold leading-relaxed text-neutral-800"
        >
          지점이 여러 곳인 가게예요. 고덕지도에서 갈 지점을 고른 뒤 그 지점 이름을 보여 주세요.
        </p>
        <p className="text-sm leading-relaxed text-neutral-600">화면을 밝게 하고 기사님이나 점원에게 보여 주세요</p>
      </div>
    </main>
  );
}
