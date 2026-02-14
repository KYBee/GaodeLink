import CategoryPage from "../../[region]/[category]/page";
import { CATEGORIES } from "@/lib/constants";

export const dynamic = "force-static";

export function generateStaticParams() {
  return CATEGORIES.map((category) => ({ category: category.id }));
}

export default function ShanghaiCategoryPage({
  params,
}: {
  params: { category: string };
}) {
  return <CategoryPage params={{ region: "shanghai", category: params.category }} />;
}
