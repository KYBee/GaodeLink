import { SEARCH_PARAM } from "@/lib/search";

interface HeaderSearchProps {
  className?: string;
  inputClassName?: string;
  placeholder?: string;
  defaultValue?: string;
}

// 자바스크립트 없이도 동작하는 검색창. 제출하면 /search?q=... 로 간다.
export default function HeaderSearch({
  className = "",
  inputClassName = "",
  placeholder = "전체 도시에서 검색 (예: 와이탄, 外滩)",
  defaultValue,
}: HeaderSearchProps) {
  return (
    <form action="/search" method="get" role="search" className={className}>
      <input
        type="search"
        name={SEARCH_PARAM}
        aria-label="전체 도시에서 검색"
        placeholder={placeholder}
        defaultValue={defaultValue}
        enterKeyHint="search"
        autoComplete="off"
        className={`w-full min-w-0 rounded-full border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--field)] px-4 text-[color:var(--ink)] outline-none placeholder:text-[color:var(--muted)] focus:border-[color:var(--point-strong)] ${inputClassName}`}
      />
    </form>
  );
}
