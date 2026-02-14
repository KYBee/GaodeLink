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
      className="rounded-full border border-[color:var(--ring)]/20 px-4 py-2 text-sm font-semibold transition hover:-translate-y-0.5 hover:border-[color:var(--ring)]/40"
    >
      {copied ? "복사됨" : label}
    </button>
  );
}
