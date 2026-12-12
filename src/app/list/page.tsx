import type { Metadata } from "next";
import MyListClient, { type MyListPlace } from "@/components/MyListClient";
import SiteHeader from "@/components/SiteHeader";
import { REGION_LABELS, REGIONS } from "@/lib/constants";
import { publishedPlaces } from "@/lib/data";
import { placeKey } from "@/lib/mylist";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "내 리스트",
  description: "담아 둔 장소를 모아 보고 고덕지도에서 바로 엽니다.",
  alternates: { canonical: "/list" },
  // 사람마다 내용이 다른 화면이라 검색에 올리지 않는다.
  robots: { index: false, follow: true },
};

export default function MyListPage() {
  const places: MyListPlace[] = publishedPlaces.map((place) => ({
    key: placeKey(place),
    slug: place.slug,
    region: place.region,
    region_code: place.region_code,
    category: place.category,
    name_ko: place.name_ko,
    name_zh: place.name_zh,
    tags: place.tags,
    is_chain: place.is_chain,
    amap_search_keyword: place.amap_search_keyword,
    amap_search_city: place.amap_search_city,
    amap_search_hint: place.amap_search_hint,
  }));
  const regions = REGIONS.map((region) => ({
    id: region.id,
    label_ko: REGION_LABELS[region.id] ?? region.label_ko,
    label_zh: region.label_zh,
  }));

  return (
    <main className="grid-overlay">
      <SiteHeader />
      <section className="container py-8 md:py-12">
        <MyListClient places={places} regions={regions} />
      </section>
    </main>
  );
}
