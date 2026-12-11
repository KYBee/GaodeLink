"use client";

import { useSyncExternalStore } from "react";

const subscribeNothing = () => () => {};
const readSearch = () => window.location.search;
const readSearchOnServer = () => "";

// 남에게 내미는 화면이라 야간 모드와 상관없이 항상 흰 바탕에 검은 글자로 둔다.
export default function ShowCard() {
  const search = useSyncExternalStore(subscribeNothing, readSearch, readSearchOnServer);
  const params = new URLSearchParams(search);
  const zh = (params.get("zh") ?? "").slice(0, 40);
  const ko = (params.get("ko") ?? "").slice(0, 60);
  const size = zh.length <= 2 ? "text-[42vw] sm:text-[220px]" : zh.length <= 4 ? "text-[22vw] sm:text-[160px]" : zh.length <= 7 ? "text-[13vw] sm:text-[110px]" : "text-[9vw] sm:text-[72px]";

  return (
    <main className="flex min-h-screen flex-col justify-between bg-white px-5 pb-8 pt-4 text-black" style={{ background: "#ffffff", color: "#000000" }}>
      <div className="flex justify-end">
        <button
          type="button"
          aria-label="닫기"
          onClick={() => window.history.back()}
          className="flex size-11 items-center justify-center rounded-full border-[1.5px] border-black"
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      <div className="flex flex-col items-center gap-5 text-center">
        <p lang="zh-CN" className="zh text-3xl font-bold">请带我去这里</p>
        <p lang="zh-CN" className={`zh break-all font-black leading-[1.05] ${size}`}>{zh || "　"}</p>
      </div>
      <div className="space-y-1 text-center text-sm leading-relaxed text-neutral-700">
        <p>위 문장: “여기로 가 주세요”{ko && ` · ${ko}`}</p>
        <p>화면을 밝게 하고 기사님이나 점원에게 보여 주세요</p>
      </div>
    </main>
  );
}
