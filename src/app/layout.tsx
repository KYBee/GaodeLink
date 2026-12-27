import "./globals.css";
import type { Metadata } from "next";
import AccountSync from "@/components/AccountSync";
import SaveLoginDialog from "@/components/SaveLoginDialog";
import VisitCounter from "@/components/VisitCounter";
import { ACCOUNT_ENABLED, SAVE_REQUIRES_LOGIN } from "@/lib/accountClient";
import { SHARE_IMAGE, SITE_ICONS } from "@/lib/seo";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  verification: {
    google: "q7rfcXkBGoHiQjtSA2fpMQKzudvl4_s1XgzUjYkbWLw",
  },
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: SITE_NAME,
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: "/",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [SHARE_IMAGE],
  },
  icons: SITE_ICONS,
};

const THEME_BOOT = `try{var t=localStorage.getItem("gaodelink:theme");if(t==="dark"||t==="light")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* 저장해 둔 화면 모드를 첫 그리기 전에 적용해 깜빡임을 막는다. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT }} />
      </head>
      <body className="antialiased">
        {children}
        {ACCOUNT_ENABLED && <AccountSync />}
        {ACCOUNT_ENABLED && <VisitCounter />}
        {ACCOUNT_ENABLED && SAVE_REQUIRES_LOGIN && <SaveLoginDialog />}
      </body>
    </html>
  );
}
