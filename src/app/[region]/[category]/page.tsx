import type { Metadata } from "next";
import { notFound } from "next/navigation";
import CityPlaceList from "@/components/CityPlaceList";
import { REGION_LABELS, REGIONS } from "@/lib/constants";
import { getPlacesByRegionCategory, getPublishedRegionCategoryPairs } from "@/lib/data";
import {
  buildPageMetadata,
  categoryDescription,
  categoryPath,
  categoryTitle,
} from "@/lib/seo";
import type { CategoryId, RegionId } from "@/lib/types";

export const dynamic = "force-static";

export function generateStaticParams() {
  return getPublishedRegionCategoryPairs().map((item) => ({
    region: item.region,
    category: item.category,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string; category: string }>;
}): Promise<Metadata> {
  const { region: rawRegion, category: rawCategory } = await params;
  const region = rawRegion as RegionId;
  const category = rawCategory as CategoryId;
  const places = getPlacesByRegionCategory(region, category);
  if (places.length === 0) return {};
  const regionLabel =
    REGION_LABELS[region] ??
    REGIONS.find((item) => item.id === region)?.label_ko ??
    region;
  return buildPageMetadata({
    title: categoryTitle(regionLabel, category),
    description: categoryDescription(
      regionLabel,
      category,
      places.map((place) => place.name_ko)
    ),
    path: categoryPath(region, category),
  });
}

// 장소 목록: 도시 화면과 같은 화면에서 분류만 바꿔 보여 준다.
export default async function CategoryPage({
  params,
}: {
  params: Promise<{ region: string; category: string }>;
}) {
  const { region: rawRegion, category: rawCategory } = await params;
  const region = rawRegion as RegionId;
  const category = rawCategory as CategoryId;
  if (getPlacesByRegionCategory(region, category).length === 0) {
    notFound();
  }
  return <CityPlaceList region={region} category={category} />;
}
