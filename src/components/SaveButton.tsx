"use client";

import { useMyList } from "@/components/useMyList";

interface SaveButtonProps {
  placeKey: string;
  placeName: string;
  className?: string;
}

export function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <path d="M6 4h12v17l-6-4-6 4z" />
    </svg>
  );
}

export default function SaveButton({ placeKey, placeName, className = "" }: SaveButtonProps) {
  const { has, toggle } = useMyList();
  const saved = has(placeKey);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `${placeName} 내 리스트에서 빼기` : `${placeName} 내 리스트에 담기`}
      onClick={() => toggle(placeKey)}
      className={`inline-flex min-h-12 items-center justify-center gap-1.5 rounded-[14px] border-[1.5px] px-4 text-[15px] font-bold transition ${
        saved
          ? "border-[color:var(--ink)] bg-[color:var(--ink)] text-[color:var(--card)]"
          : "border-[color:var(--ring)]/30 bg-transparent text-[color:var(--ink)] hover:border-[color:var(--ring)]/60"
      } ${className}`}
    >
      <BookmarkIcon filled={saved} />
      {saved ? "담김" : "담기"}
    </button>
  );
}
