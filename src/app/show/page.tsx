import type { Metadata } from "next";
import ShowCard from "@/components/ShowCard";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "보여주기",
  description: "택시 기사나 점원에게 보여 주는 큰 한자 화면.",
  robots: { index: false, follow: false },
};

export default function ShowPage() {
  return <ShowCard />;
}
