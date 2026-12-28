import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import StatsClient from "@/components/StatsClient";

export const dynamic = "force-static";

// 운영자만 보는 화면이라 어디에도 링크하지 않고 검색에도 올리지 않는다.
export const metadata: Metadata = {
  title: "고덕링크 숫자",
  description: "방문과 공유를 센 숫자입니다. 운영자만 봅니다.",
  robots: { index: false, follow: false },
};

export default function StatsPage() {
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <section className="container max-w-3xl py-8 md:py-12">
        <StatsClient />
      </section>
    </main>
  );
}
