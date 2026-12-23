"use client";

import { useEffect } from "react";

const SHOWN_MS = 5000;

/** 화면 아래에 잠깐 떴다 사라지는 한마디. 비어 있을 때도 자리를 두어야 읽기 프로그램이 바뀐 글을 읽는다. */
export default function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  useEffect(() => {
    if (!text) return;
    const timer = window.setTimeout(onDone, SHOWN_MS);
    return () => window.clearTimeout(timer);
  }, [text, onDone]);

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 bottom-[max(1.5rem,env(safe-area-inset-bottom))] z-50 flex justify-center px-5"
    >
      {text && (
        <p className="max-w-md break-keep rounded-2xl bg-[color:var(--ink)] px-5 py-3.5 text-[15px] font-bold leading-snug text-[color:var(--card)] shadow-lg">
          {text}
        </p>
      )}
    </div>
  );
}
