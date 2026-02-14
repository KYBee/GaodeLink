"use client";

import { useMemo, useState } from "react";
import type { Place } from "@/lib/types";
import SearchBar from "@/components/SearchBar";
import PlaceCard from "@/components/PlaceCard";

interface PlaceListClientProps {
  places: Place[];
  region: string;
}

export default function PlaceListClient({
  places,
  region,
}: PlaceListClientProps) {
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return places;

    return places.filter((place) => {
      const pool = [
        place.name_ko,
        place.name_zh,
        place.tags.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return pool.includes(normalized);
    });
  }, [places, query]);

  return (
    <div className="space-y-6">
      <SearchBar value={query} onChange={setQuery} />
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((place) => (
          <PlaceCard key={place.id} place={place} region={region} />
        ))}
      </div>
      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-[color:var(--ring)]/30 p-6 text-center text-sm text-[color:var(--muted)]">
          검색 결과가 없습니다. 다른 키워드를 입력해보세요.
        </div>
      )}
    </div>
  );
}
