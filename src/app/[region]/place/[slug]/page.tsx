import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import PlaceDetail from "@/components/PlaceDetail";
import { REGION_LABELS, REGIONS } from "@/lib/constants";
import {
  getBrandById,
  getPlaceBySlug,
  normalizeSlugForRegion,
  publishedPlaces,
} from "@/lib/data";
import {
  buildPageMetadata,
  placeCanonicalPath,
  placeDescription,
  placeTitle,
} from "@/lib/seo";
import type { RegionId } from "@/lib/types";

export const dynamic = "force-static";

export function generateStaticParams() {
  return publishedPlaces.map((place) => ({
    region: place.region,
    slug: place.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string; slug: string }>;
}): Promise<Metadata> {
  const { region: rawRegion, slug: rawSlug } = await params;
  const region = rawRegion as RegionId;
  const place = getPlaceBySlug(region, normalizeSlugForRegion(region, rawSlug));
  if (!place) return {};
  const regionLabel =
    REGION_LABELS[region] ??
    REGIONS.find((item) => item.id === region)?.label_ko ??
    region;
  return buildPageMetadata({
    title: placeTitle(place, regionLabel),
    description: placeDescription(place, regionLabel),
    path: placeCanonicalPath(place),
  });
}

export default async function PlaceDetailPage({
  params,
}: {
  params: Promise<{ region: string; slug: string }>;
}) {
  const { region: rawRegion, slug: rawSlug } = await params;
  const region = rawRegion as RegionId;

  const normalizedSlug = normalizeSlugForRegion(region, rawSlug);
  if (normalizedSlug !== rawSlug) {
    permanentRedirect(`/${region}/place/${normalizedSlug}`);
  }

  const place = getPlaceBySlug(region, normalizedSlug);
  if (!place) {
    notFound();
  }

  const brand = place.brand_id ? getBrandById(place.brand_id) : undefined;
  return <PlaceDetail place={place} brand={brand} />;
}
