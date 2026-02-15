import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "고덕링크",
  description: "고덕지도 POI 원클릭 큐레이션",
  icons: {
    icon: "/gaodelink.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="antialiased">{children}</body>
    </html>
  );
}
