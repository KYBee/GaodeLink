import RegionPage from "../[region]/page";

export const dynamic = "force-static";

export default function ShanghaiPage() {
  return <RegionPage params={{ region: "shanghai" }} />;
}
