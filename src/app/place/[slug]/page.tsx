import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import PlaceDetail from "@/components/PlaceDetail";
import { REGION_LABELS } from "@/lib/constants";
import {
  getBrandById,
  getPlaceById,
  publishedPlaces,
  resolvePlaceBySlugInput,
} from "@/lib/data";
import {
  buildPageMetadata,
  placeCanonicalPath,
  placeDescription,
  placeTitle,
} from "@/lib/seo";

// 예전에 공유된 /place/{id}, /place/{slug} 주소를 계속 열어 주는 호환 경로.
// 검색엔진에는 /{region}/place/{slug} 를 정식 주소로 알린다.
export function generateStaticParams() {
  const keys = new Set<string>();
  for (const place of publishedPlaces) {
    keys.add(place.id);
    keys.add(place.slug);
  }
  return Array.from(keys).map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const place = getPlaceById(slug) ?? resolvePlaceBySlugInput(slug).place;
  if (!place) return {};
  const regionLabel = REGION_LABELS[place.region] ?? place.region;
  return buildPageMetadata({
    title: placeTitle(place, regionLabel),
    description: placeDescription(place, regionLabel),
    path: placeCanonicalPath(place),
  });
}

export default async function PlaceDetailPage({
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
    permanentRedirect(`/place/${canonicalSlug}`);
  }

  if (!place) {
    notFound();
  }

  const brand = place.brand_id ? getBrandById(place.brand_id) : undefined;
  return <PlaceDetail place={place} brand={brand} />;
}
