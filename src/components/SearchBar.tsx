"use client";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

export default function SearchBar({
  value,
  onChange,
  placeholder = "장소 이름/태그로 검색",
}: SearchBarProps) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[color:var(--ring)]/15 bg-[color:var(--card)] px-4 py-3 shadow-sm">
      <span className="shrink-0 whitespace-nowrap text-sm font-semibold text-[color:var(--muted)]">
        검색
      </span>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full bg-transparent text-sm outline-none placeholder:text-[color:var(--muted)]"
      />
    </div>
  );
}
