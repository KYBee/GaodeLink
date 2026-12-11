import Link from "next/link";
import type { Place } from "@/lib/types";

interface PlaceCardProps {
  place: Place;
}

export default function PlaceCard({ place }: PlaceCardProps) {
  return (
    <Link
      href={`/${place.region}/place/${place.slug}`}
      className="group block rounded-3xl border border-[color:var(--ring)]/10 bg-[color:var(--card)] p-6 shadow-[0_10px_24px_rgba(31,26,23,0.08)] transition hover:-translate-y-1 hover:border-[color:var(--ring)]/30"
    >
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-[color:var(--muted)]">
        {place.category}
      </p>
      <h3 className="mt-3 text-xl font-semibold leading-tight">
        {place.name_ko}
      </h3>
      <p className="text-sm text-[color:var(--muted)]">{place.name_zh}</p>
      {place.short_desc && (
        <p className="mt-2 text-sm text-[color:var(--muted)]">
          {place.short_desc}
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        {place.tags.map((tag) => (
          <span
            key={tag}
            className="rounded-full bg-black/5 px-3 py-1 text-xs font-medium"
          >
            #{tag}
          </span>
        ))}
      </div>
    </Link>
  );
}
