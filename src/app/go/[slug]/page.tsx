import type { Metadata } from "next";
import { permanentRedirect } from "next/navigation";
import { getPlaceById, publishedPlaces, resolvePlaceBySlugInput } from "@/lib/data";
import RedirectClient from "./redirect-client";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export function generateStaticParams() {
  const keys = new Set<string>();
  for (const place of publishedPlaces) {
    keys.add(place.id);
    keys.add(place.slug);
  }
  return Array.from(keys).map((slug) => ({ slug }));
}

export default async function GoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const placeById = getPlaceById(slug);
  const { place, canonicalSlug, wasLegacySlug } = placeById
    ? { place: placeById, canonicalSlug: slug, wasLegacySlug: false }
    : resolvePlaceBySlugInput(slug);

  if (wasLegacySlug) {
    permanentRedirect(`/go/${canonicalSlug}`);
  }

  if (!place) {
    return (
      <main className="grid-overlay">
        <section className="container flex min-h-screen items-center justify-center py-20">
          <div className="surface max-w-md space-y-2 p-6 text-center">
            <h1 className="text-lg font-semibold">장소를 찾을 수 없습니다</h1>
            <p className="text-sm text-[color:var(--muted)]">
              잘못된 주소이거나 삭제된 장소입니다.
            </p>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="grid-overlay">
      <section className="container flex min-h-screen items-center justify-center py-20">
        <RedirectClient place={place} />
      </section>
    </main>
  );
}
