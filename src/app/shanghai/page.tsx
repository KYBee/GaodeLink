import type { Metadata } from "next";
import RegionPage, {
  generateMetadata as generateRegionMetadata,
} from "../[region]/page";

export const dynamic = "force-static";

// /shanghai 는 정적 폴더라 [region] 화면을 그대로 빌려 쓴다.
export async function generateMetadata(): Promise<Metadata> {
  return generateRegionMetadata({ params: Promise.resolve({ region: "shanghai" }) });
}

export default async function ShanghaiPage() {
  return <RegionPage params={Promise.resolve({ region: "shanghai" })} />;
}
