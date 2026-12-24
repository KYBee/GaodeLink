import type { Metadata } from "next";
import { SITE_NAME } from "./site";
import type { CategoryId, Place } from "./types";

const DESCRIPTION_LIMIT = 155;

export interface ShareImage {
  url: string;
  width?: number;
  height?: number;
  alt: string;
}

// 링크를 보낼 때 뜨는 공통 그림. 페이지에 맞는 그림이 따로 없으면 이 그림을 쓴다.
export const SHARE_IMAGE: ShareImage = {
  url: "/share.png",
  width: 1200,
  height: 630,
  alt: "고덕링크 - 한자 입력 없이 고덕지도 열기",
};

// 원본 로고(gaodelink.png)는 4.9MB라 줄인 파일을 아이콘으로 쓴다.
export const SITE_ICONS = {
  icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
  apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
};

const CATEGORY_SEO_LABELS: Record<CategoryId, string> = {
  travel: "여행지",
  food: "맛집",
  mart: "마트·쇼핑",
};

function clamp(text: string, limit = DESCRIPTION_LIMIT): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= limit) return normalized;
  return `${normalized.slice(0, limit - 1).trimEnd()}…`;
}

// slug 는 체인 매장처럼 지역 간에 겹칠 수 있어 지역을 포함한 주소를 정식 주소로 쓴다.
export function placeCanonicalPath(
  place: Pick<Place, "region" | "slug">
): string {
  return `/${place.region}/place/${place.slug}`;
}

export function regionPath(region: string): string {
  return `/${region}`;
}

export function categoryPath(region: string, category: string): string {
  return `/${region}/${category}`;
}

export function placeTitle(
  place: Pick<Place, "name_ko" | "name_zh">,
  regionLabel: string
): string {
  return `${place.name_ko}(${place.name_zh}) 고덕지도 링크 - ${regionLabel}`;
}

export function placeDescription(
  place: Pick<Place, "name_ko" | "name_zh" | "short_desc" | "long_desc">,
  regionLabel: string
): string {
  const intro = (place.long_desc ?? place.short_desc ?? "").trim();
  const sentence = intro && !/[.!?。]$/.test(intro) ? `${intro}.` : intro;
  const guide = `한자 입력 없이 고덕지도에서 ${regionLabel} ${place.name_ko}(${place.name_zh}) 바로 열기.`;
  return clamp(sentence ? `${guide} ${sentence}` : guide);
}

export function regionTitle(regionLabel: string, regionZh?: string): string {
  const zh = regionZh ? `(${regionZh})` : "";
  return `${regionLabel}${zh} 고덕지도 장소 모음`;
}

export function regionDescription(
  regionLabel: string,
  tagline: string | undefined,
  placeCount: number
): string {
  const lead = tagline ? `${tagline}. ` : "";
  return clamp(
    `${lead}${regionLabel} 여행지·맛집·마트·쇼핑 ${placeCount}곳을 한자 입력 없이 고덕지도에서 원클릭으로 엽니다.`
  );
}

export function categoryTitle(regionLabel: string, category: CategoryId): string {
  return `${regionLabel} ${CATEGORY_SEO_LABELS[category] ?? category} 고덕지도 링크 모음`;
}

export function categoryDescription(
  regionLabel: string,
  category: CategoryId,
  placeNames: string[]
): string {
  const label = CATEGORY_SEO_LABELS[category] ?? category;
  const sample = placeNames.slice(0, 4).join(", ");
  const lead = sample ? `${sample} 등 ` : "";
  return clamp(
    `${lead}${regionLabel} ${label} ${placeNames.length}곳을 고덕지도에서 바로 여는 링크 모음. 한자 검색 없이 원클릭.`
  );
}

export function bundleTitle(title: string, regionLabel: string): string {
  return `${title} - ${regionLabel} 고덕지도 묶음`;
}

export function bundleDescription(title: string, placeNames: string[]): string {
  const names = placeNames.slice(0, 5).join(", ");
  return clamp(
    `${title}: ${names}. 한자 입력 없이 고덕지도에서 한 곳씩 바로 열고, 한 번에 내 리스트에 담을 수 있어요.`
  );
}

export function buildPageMetadata(input: {
  title: string;
  description: string;
  path: string;
  image?: ShareImage;
}): Metadata {
  const image = input.image ?? SHARE_IMAGE;
  return {
    title: input.title,
    description: input.description,
    alternates: { canonical: input.path },
    openGraph: {
      type: "website",
      locale: "ko_KR",
      siteName: SITE_NAME,
      title: input.title,
      description: input.description,
      url: input.path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [image],
    },
  };
}

export function placeJsonLd(
  place: Pick<
    Place,
    | "name_ko"
    | "name_zh"
    | "region"
    | "slug"
    | "category"
    | "short_desc"
    | "long_desc"
    | "address_zh"
  >,
  regionLabel: string,
  siteUrl: string
): Record<string, unknown> {
  const type =
    place.category === "food"
      ? "Restaurant"
      : place.category === "mart"
        ? "Store"
        : "TouristAttraction";
  const description = place.long_desc ?? place.short_desc;
  return {
    "@context": "https://schema.org",
    "@type": type,
    name: place.name_ko,
    alternateName: place.name_zh,
    ...(description ? { description } : {}),
    url: `${siteUrl}${placeCanonicalPath(place)}`,
    address: {
      "@type": "PostalAddress",
      ...(place.address_zh ? { streetAddress: place.address_zh } : {}),
      addressLocality: regionLabel,
      addressCountry: "CN",
    },
  };
}
