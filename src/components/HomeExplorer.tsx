"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import SearchBar from "@/components/SearchBar";

export interface HomeRegionCard {
  id: string;
  label_ko: string;
  label_zh: string;
  tagline: string;
  count: number;
}

export interface HomeSearchItem {
  id: string;
  href: string;
  name_ko: string;
  name_zh: string;
  tags: string[];
  context: string;
}

const MAX_RESULTS = 30;

export default function HomeExplorer({
  regions,
  items,
}: {
  regions: HomeRegionCard[];
  items: HomeSearchItem[];
}) {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!normalized) return [];
    return items.filter((item) =>
      [item.name_ko, item.name_zh, item.tags.join(" "), item.context]
        .join(" ")
        .toLowerCase()
        .includes(normalized)
    );
  }, [items, normalized]);

  return (
    <div className="space-y-6">
      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder="전체 도시에서 검색 (예: 와이탄, 外滩, 훠궈)"
      />

      {normalized ? (
        <div className="space-y-3">
          <p className="text-sm text-[color:var(--muted)]">
            검색 결과 {matches.length}곳
            {matches.length > MAX_RESULTS && ` · 상위 ${MAX_RESULTS}곳만 표시`}
          </p>
          <ul className="grid gap-3 md:grid-cols-2">
            {matches.slice(0, MAX_RESULTS).map((item) => (
              <li key={item.id}>
                <Link
                  href={item.href}
                  className="surface flex min-w-0 items-center justify-between gap-4 px-5 py-4 transition hover:border-[color:var(--point)]/40"
                >
                  <span className="min-w-0">
                    <span className="block break-words font-semibold">
                      {item.name_ko}
                    </span>
                    <span className="block text-sm text-[color:var(--muted)]">
                      {item.name_zh}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold text-[color:var(--muted)]">
                    {item.context}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {matches.length === 0 && (
            <div className="rounded-2xl border border-dashed border-[color:var(--ring)]/30 p-6 text-center text-sm text-[color:var(--muted)]">
              검색 결과가 없습니다. 다른 키워드를 입력해보세요.
            </div>
          )}
        </div>
      ) : (
        <div id="regions" className="grid scroll-mt-6 gap-4 md:grid-cols-2">
          {regions.map((region) => (
            <Link
              key={region.id}
              href={`/${region.id}/travel`}
              className="surface relative flex min-w-0 items-center justify-between gap-4 overflow-hidden px-5 py-5 transition-transform duration-200 hover:scale-[1.02] hover:shadow-[0_16px_32px_rgba(31,26,23,0.14)] hover:border-[color:var(--point)]/40 md:px-6 md:py-6"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[color:var(--muted)]">
                  장소 {region.count}곳
                </p>
                <h2 className="mt-2 break-words text-xl font-semibold">
                  {region.label_ko}
                </h2>
                <p className="text-sm text-[color:var(--muted)]">
                  {region.tagline}
                </p>
              </div>
              <span className="pointer-events-none absolute bottom-4 right-6 text-5xl font-semibold text-[color:var(--point)]/20">
                {region.label_zh}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
