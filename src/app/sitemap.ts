import { getAllPosts } from "@/lib/blog";
import type { MetadataRoute } from "next";
import { bundlePath } from "@/lib/bundles";
import { getAllCardNews } from "@/lib/cardnews";
import {
  bundles,
  getPublishedRegionCategoryPairs,
  getPublishedRegions,
  publishedPlaces,
} from "@/lib/data";
import { ACCOUNT_ENABLED } from "@/lib/accountClient";
import { PRIVACY_OPEN_ITEMS } from "@/lib/privacy";
import { categoryPath, placeCanonicalPath, regionPath } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const dynamic = "force-static";


export default function sitemap(): MetadataRoute.Sitemap {
  const home: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/guide`, changeFrequency: "monthly", priority: 0.7 },
    ...(getAllPosts().length
      ? [
          { url: `${SITE_URL}/blog`, changeFrequency: "weekly" as const, priority: 0.8 },
          ...getAllPosts().map((post) => ({
            url: `${SITE_URL}/blog/${post.slug}`,
            lastModified: post.date,
            changeFrequency: "monthly" as const,
            priority: 0.8,
          })),
        ]
      : []),
    { url: `${SITE_URL}/arrival-card`, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/phrases`, changeFrequency: "monthly", priority: 0.7 },
    ...(ACCOUNT_ENABLED && PRIVACY_OPEN_ITEMS.length === 0
      ? [{ url: `${SITE_URL}/privacy`, changeFrequency: "yearly" as const, priority: 0.2 }]
      : []),
  ];

  const regions: MetadataRoute.Sitemap = getPublishedRegions().map((region) => ({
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

  const bundlePages: MetadataRoute.Sitemap = bundles.map((bundle) => ({
    url: `${SITE_URL}${bundlePath(bundle)}`,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  const cardNews: MetadataRoute.Sitemap = getAllCardNews().map((item) => ({
    url: `${SITE_URL}/cardnews/${item.slug}`,
    lastModified: item.date,
    changeFrequency: "monthly",
    priority: 0.5,
  }));
  const cardNewsIndex: MetadataRoute.Sitemap = cardNews.length
    ? [{ url: `${SITE_URL}/cardnews`, changeFrequency: "weekly", priority: 0.6 }]
    : [];

  return [...home, ...regions, ...categories, ...bundlePages, ...cardNewsIndex, ...cardNews, ...places];
}
