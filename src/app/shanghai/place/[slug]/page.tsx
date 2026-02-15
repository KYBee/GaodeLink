import PlaceDetailPage from "../../../[region]/place/[slug]/page";
import { publishedPlaces } from "@/lib/data";

export const dynamic = "force-static";

export function generateStaticParams() {
  return publishedPlaces
    .filter((place) => place.region === "shanghai")
    .map((place) => ({ slug: place.slug }));
}

export default async function ShanghaiPlacePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <PlaceDetailPage
      params={Promise.resolve({ region: "shanghai", slug })}
    />
  );
}
