"use client";

import { useState } from "react";
import { copyToClipboard } from "@/lib/clipboard";

interface CopyButtonProps {
  label: string;
  value: string;
}

export default function CopyButton({ label, value }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="w-full sm:w-auto rounded-full px-5 py-3 text-center text-sm font-semibold transition border border-[color:var(--ring)]/30 bg-transparent text-[color:var(--ink)] hover:border-[color:var(--point)]/40"
    >
      {copied ? "복사됨" : label}
    </button>
  );
}
