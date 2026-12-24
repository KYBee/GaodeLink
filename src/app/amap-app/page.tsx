import type { Metadata } from "next";
import AmapAppHelp from "@/components/AmapAppHelp";
import SiteHeader from "@/components/SiteHeader";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "고덕지도가 열리지 않았어요",
  description: "고덕지도 앱을 설치하면 고덕링크에서 장소를 바로 열 수 있습니다.",
  alternates: { canonical: "/amap-app" },
  robots: { index: false, follow: true },
};

export default function AmapAppPage() {
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <section className="container max-w-xl space-y-6 py-8 md:py-12">
        <AmapAppHelp />
      </section>
    </main>
  );
}
