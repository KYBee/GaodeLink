import PlaceDetailPage from "../../../[region]/place/[slug]/page";
import { publishedPlaces } from "@/lib/data";

export const dynamic = "force-static";

export function generateStaticParams() {
  return publishedPlaces
    .filter((place) => place.region === "shanghai")
    .map((place) => ({ slug: place.slug }));
}

export default function ShanghaiPlacePage({
  params,
}: {
  params: { slug: string };
}) {
  return <PlaceDetailPage params={{ region: "shanghai", slug: params.slug }} />;
}
