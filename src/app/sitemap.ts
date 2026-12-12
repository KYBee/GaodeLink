import { getAllPosts } from "@/lib/blog";
import type { MetadataRoute } from "next";
import {
  getPublishedRegionCategoryPairs,
  getPublishedRegions,
  publishedPlaces,
} from "@/lib/data";
import { categoryPath, placeCanonicalPath, regionPath } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

// /shanghai 는 /shanghai/travel 로 리다이렉트되므로 사이트맵에서 제외한다.
const REDIRECT_ONLY_REGIONS = new Set(["shanghai"]);

export default function sitemap(): MetadataRoute.Sitemap {
  const home: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/guide`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/blog`, changeFrequency: "weekly", priority: 0.8 },
    ...getAllPosts().map((post) => ({
      url: `${SITE_URL}/blog/${post.slug}`,
      lastModified: post.date,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
  ];

  const regions: MetadataRoute.Sitemap = getPublishedRegions()
    .filter((region) => !REDIRECT_ONLY_REGIONS.has(region))
    .map((region) => ({
      url: `${SITE_URL}${regionPath(region)}`,
      changeFrequency: "weekly",
      priority: 0.8,
    }));

  const categories: MetadataRoute.Sitemap = getPublishedRegionCategoryPairs().map(
    (item) => ({
      url: `${SITE_URL}${categoryPath(item.region, item.category)}`,
      changeFrequency: "weekly",
      priority: 0.8,
    })
  );

  const places: MetadataRoute.Sitemap = publishedPlaces.map((place) => ({
    url: `${SITE_URL}${placeCanonicalPath(place)}`,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [...home, ...regions, ...categories, ...places];
}
