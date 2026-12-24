"use client";

import { useState, useSyncExternalStore } from "react";
import SearchResultCard from "@/components/SearchResultCard";
import { SEARCH_PARAM, searchPath, type SearchItem } from "@/lib/search";
import { buildSearchView, readSearchQuery } from "@/lib/searchView";

// 뒤로/앞으로 가기로 주소가 바뀌면 다시 읽는다.
const subscribeHistory = (onChange: () => void) => {
  window.addEventListener("popstate", onChange);
  return () => window.removeEventListener("popstate", onChange);
};
const readSearch = () => window.location.search;
const readSearchOnServer = () => "";
const subscribeNothing = () => () => {};

export default function SearchResults({ items }: { items: SearchItem[] }) {
  const urlQuery = readSearchQuery(useSyncExternalStore(subscribeHistory, readSearch, readSearchOnServer));
  const hydrated = useSyncExternalStore(subscribeNothing, () => true, () => false);
  // 입력 중에는 입력값을, 아니면 주소의 검색어를 쓴다.
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? urlQuery;
  const view = buildSearchView(items, query);

  const handleChange = (value: string) => {
    setTyped(value);
    window.history.replaceState(window.history.state, "", searchPath(value));
  };

  return (
    <div className="flex flex-col gap-3.5">
      <form
        action="/search"
        method="get"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          (event.currentTarget.elements.namedItem(SEARCH_PARAM) as HTMLInputElement | null)?.blur();
        }}
      >
        <input
          type="search"
          name={SEARCH_PARAM}
          aria-label="전체 도시에서 검색"
          placeholder="전체 도시에서 검색 (예: 와이탄, 外滩, 훠궈)"
          value={query}
          onChange={(event) => handleChange(event.target.value)}
          enterKeyHint="search"
          autoComplete="off"
          className="h-12 w-full min-w-0 rounded-full border-[1.5px] border-[color:var(--ring)]/30 bg-[color:var(--field)] px-4 text-[15px] text-[color:var(--ink)] outline-none placeholder:text-[color:var(--muted)] focus:border-[color:var(--point-strong)]"
        />
      </form>

      {!hydrated ? null : !view.query ? (
        <p className="rounded-[18px] border border-dashed border-[color:var(--ring)]/30 px-4 py-6 text-center text-sm text-[color:var(--muted)]">
          장소 이름을 한글이나 한자로 입력하세요. 예: 와이탄, 外滩, 훠궈
        </p>
      ) : view.total === 0 ? (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-[18px] border border-dashed border-[color:var(--ring)]/30 px-4 py-8 text-center"
        >
          <p className="text-base font-bold">검색 결과가 없어요</p>
          <p className="text-sm text-[color:var(--muted)]">
            글자를 줄이거나 다른 이름으로 찾아보세요. 도시에서 직접 고를 수도 있어요.
          </p>
        </div>
      ) : null}
      {hydrated && view.query && view.total === 0 && view.suggestions.length > 0 && (
        <section aria-labelledby="search-suggest" className="flex flex-col gap-3">
          <h2 id="search-suggest" className="text-sm font-bold text-[color:var(--muted)]">
            혹시 이 장소를 찾으세요?
          </h2>
          <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
            {view.suggestions.map((item) => (
              <li key={item.key} className="grid">
                <SearchResultCard item={item} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {!hydrated || !view.query || view.total === 0 ? null : (
        <>
          <p role="status" className="text-sm font-bold text-[color:var(--muted)]">
            전체 도시에서 {view.total}곳
          </p>
          <ul className="grid gap-3 md:grid-cols-2 md:gap-4">
            {view.shown.map((item) => (
              <li key={item.key} className="grid">
                <SearchResultCard item={item} />
              </li>
            ))}
          </ul>
          {view.truncated && (
            <p className="text-center text-sm text-[color:var(--muted)]">
              앞쪽 {view.shown.length}곳만 보여요. 검색어를 더 자세히 적어 보세요.
            </p>
          )}
        </>
      )}
    </div>
  );
}
