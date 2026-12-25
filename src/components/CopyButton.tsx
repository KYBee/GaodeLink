"use client";

import { useState } from "react";
import { copyToClipboard } from "@/lib/clipboard";

interface CopyButtonProps {
  label: string;
  value: string;
}

export default function CopyButton({ label, value }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    setFailed(!ok);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleCopy}
        className="w-full sm:w-auto rounded-full px-5 py-3 text-center text-sm font-semibold transition border border-[color:var(--ring)]/30 bg-transparent text-[color:var(--ink)] hover:border-[color:var(--point)]/40"
      >
        {copied ? "복사됨" : label}
      </button>
      {/* 복사가 막힌 브라우저(앱 안 브라우저 등)에서는 직접 길게 눌러 복사할 수 있게 글자를 보여 준다. */}
      {failed && (
        <span role="alert" className="col-span-2 block w-full basis-full rounded-2xl border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-3 text-left">
          <span className="block text-sm font-bold">복사하지 못했어요. 아래 글자를 길게 눌러 복사해 주세요.</span>
          <input
            readOnly
            value={value}
            aria-label={`${label}할 내용`}
            onFocus={(event) => event.currentTarget.select()}
            className="mt-2 min-h-11 w-full rounded-xl border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--field)] px-3 text-base outline-none focus:border-[color:var(--point-strong)]"
          />
        </span>
      )}
    </>
  );
}
