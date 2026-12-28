import type { Metadata } from "next";
import PrivacyBody from "@/components/PrivacyBody";
import SiteHeader from "@/components/SiteHeader";
import { features } from "@/lib/features";
import { privacyVersion, readPrivacySettings } from "@/lib/privacy";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

// 로그인 스위치와 상관없이 늘 있는 화면이다.
const settings = readPrivacySettings(process.env);
// 빌드한 날 고른 방침은 HTML에만 쓴다. 시행일이 지나면 브라우저가 새 방침으로 바꿔 보인다.
const builtVersion = privacyVersion(features.privacyV2From(), Date.now());

export const metadata: Metadata = {
  ...buildPageMetadata({
    title: "개인정보 처리방침",
    description: "고덕링크가 로그인한 이용자의 어떤 정보를 왜 저장하고 언제 지우는지 적었습니다.",
    path: "/privacy",
  }),
  // 초안인 동안에는 검색에 올리지 않는다.
  ...(settings.draft ? { robots: { index: false, follow: true } } : {}),
};

export default function PrivacyPage() {
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <PrivacyBody
        operatorName={settings.operatorName}
        contact={settings.contact}
        draft={settings.draft}
        initial={builtVersion}
      />
    </main>
  );
}
