import { permanentRedirect } from "next/navigation";
import { publishedPlaces, resolvePlaceBySlugInput } from "@/lib/data";
import RedirectClient from "./redirect-client";

export function generateStaticParams() {
  return publishedPlaces.map((place) => ({ slug: place.slug }));
}

export default async function GoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { place, canonicalSlug, wasLegacySlug } = resolvePlaceBySlugInput(slug);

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
        <RedirectClient
          poiid={place.amap_poiid}
          amapUri={place.amap_uri}
          nameZh={place.name_zh}
          searchKeyword={place.amap_search_keyword ?? place.name_zh}
          searchCity={place.amap_search_city ?? ""}
        />
      </section>
    </main>
  );
}
