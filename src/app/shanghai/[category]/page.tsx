import type { Metadata } from "next";
import RegionCategoryPage, {
  generateMetadata as generateRegionMetadata,
  generateStaticParams as generateRegionStaticParams,
} from "../../[region]/[category]/page";

export const dynamic = "force-static";

export function generateStaticParams() {
  return generateRegionStaticParams()
    .filter((item) => item.region === "shanghai")
    .map((item) => ({ category: item.category }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  return generateRegionMetadata({
    params: Promise.resolve({ region: "shanghai", category }),
  });
}

export default async function ShanghaiCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  return (
    <RegionCategoryPage
      params={Promise.resolve({
        region: "shanghai",
        category,
      })}
    />
  );
}
