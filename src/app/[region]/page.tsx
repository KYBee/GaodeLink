import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CityPlaceList from "@/components/CityPlaceList";
import { categoryTabs, countByCategory } from "@/lib/cityOverview";
import { REGIONS } from "@/lib/constants";
import { getPublishedPlacesByRegion, getPublishedRegions } from "@/lib/data";
import {
  buildPageMetadata,
  regionDescription,
  regionPath,
  regionTitle,
} from "@/lib/seo";
import type { RegionId } from "@/lib/types";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getPublishedRegions().map((region) => ({ region }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string }>;
}): Promise<Metadata> {
  const { region: regionParam } = await params;
  const places = getPublishedPlacesByRegion(regionParam);
  if (places.length === 0) return {};
  const known = REGIONS.find((item) => item.id === regionParam);
  const label = known?.label_ko ?? regionParam;
  return buildPageMetadata({
    title: regionTitle(label, known?.label_zh),
    description: regionDescription(label, known?.tagline, places.length),
    path: regionPath(regionParam),
  });
}

// 도시 화면: 분류 카드를 따로 보여 주지 않고 첫 분류(보통 여행지) 목록을 바로 보여 준다.
export default async function RegionPage({
  params,
}: {
  params: Promise<{ region: string }>;
}) {
  const { region: regionParam } = await params;
  const places = getPublishedPlacesByRegion(regionParam);
  if (places.length === 0) {
    notFound();
  }
  const region = regionParam as RegionId;
  const first = categoryTabs(countByCategory(places))[0];
  return <CityPlaceList region={region} category={first.id} showBundles />;
}
