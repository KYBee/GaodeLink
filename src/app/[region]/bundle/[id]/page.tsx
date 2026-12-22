import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import AmapOpenButton from "@/components/AmapOpenButton";
import { ChainNote, MapButtonLabel } from "@/components/MapButtonLabel";
import BundleSaveAll from "@/components/BundleSaveAll";
import PhoneQrButton from "@/components/PhoneQrButton";
import SiteHeader from "@/components/SiteHeader";
import { bundlePath } from "@/lib/bundles";
import { rankLabel, resolveRegion } from "@/lib/cityOverview";
import { bundles, getBundle, getBundlePlaces } from "@/lib/data";
import { getMapTarget } from "@/lib/mapTarget";
import { placeKey } from "@/lib/mylist";
import { buildPageMetadata, bundleDescription, bundleTitle, placeCanonicalPath } from "@/lib/seo";

export const dynamic = "force-static";
export const dynamicParams = false;

// 정적 내보내기는 빈 목록이면 빌드가 멈춘다. 묶음이 없을 땐 404로 끝나는 자리표시 하나를 만든다.
const EMPTY_BUNDLE_PARAM = { region: "_", id: "_" };

export function generateStaticParams() {
  const params = bundles.map((bundle) => ({ region: bundle.region, id: bundle.id }));
  return params.length > 0 ? params : [EMPTY_BUNDLE_PARAM];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ region: string; id: string }>;
}): Promise<Metadata> {
  const { region, id } = await params;
  const bundle = getBundle(region, id);
  if (!bundle) return {};
  return buildPageMetadata({
    title: bundleTitle(bundle.title, resolveRegion(region).label_ko),
    description: bundleDescription(
      bundle.title,
      getBundlePlaces(bundle).map((place) => place.name_ko)
    ),
    path: bundlePath(bundle),
  });
}

// 묶음 페이지: 카드뉴스에서 본 장소들을 번호 순서대로. 한 번에 내 리스트에 담을 수 있다.
export default async function BundlePage({
  params,
}: {
  params: Promise<{ region: string; id: string }>;
}) {
  const { region: regionParam, id } = await params;
  const bundle = getBundle(regionParam, id);
  const places = bundle ? getBundlePlaces(bundle) : [];
  if (!bundle || places.length === 0) {
    notFound();
  }

  const region = resolveRegion(bundle.region);
  const eyebrow = bundle.eyebrow ?? region.label_ko;

  return (
    <main className="grid-overlay min-h-screen">
      <SiteHeader back={{ href: `/${region.id}`, label: region.label_ko }} />
      <section className="container flex max-w-[832px] flex-col gap-3.5 pb-12 pt-3.5 md:gap-6 md:pb-16 md:pt-10">
        <header className="flex flex-col gap-1 md:gap-1.5">
          <p className="text-[13px] font-bold text-[color:var(--accent-text)] md:text-sm">묶음 · {eyebrow}</p>
          <h1 className="text-[28px] font-black tracking-tight md:text-[44px]">{bundle.title}</h1>
          {bundle.intro && (
            <p className="text-sm text-[color:var(--muted)] md:text-base">{bundle.intro}</p>
          )}
        </header>

        <div className="flex flex-wrap gap-2.5">
          <BundleSaveAll placeKeys={places.map((place) => placeKey(place))} className="w-full md:w-auto" />
          <PhoneQrButton className="hidden min-h-[52px] items-center justify-center rounded-2xl border-[1.5px] border-[color:var(--ring)]/30 px-6 text-base font-bold transition hover:border-[color:var(--ring)]/60 md:inline-flex" />
        </div>

        <ol
          aria-label={`${bundle.title} 장소`}
          className="flex flex-col divide-y divide-[color:var(--ring)]/12 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-4 py-1 md:px-6"
        >
          {places.map((place, index) => {
            const target = getMapTarget(place);
            return (
              <li key={placeKey(place)} className="flex items-center gap-2.5 py-2.5 md:gap-5 md:py-4">
                <span aria-hidden="true" className="w-7 shrink-0 text-lg font-black text-[color:var(--accent-text)] md:w-11 md:text-[26px]">
                  {rankLabel(index)}
                </span>
                <Link
                  href={placeCanonicalPath(place)}
                  className="flex min-w-0 flex-1 flex-col md:flex-row md:flex-wrap md:items-baseline md:gap-x-3.5 md:gap-y-1"
                >
                  <span lang="zh-CN" className="zh break-words text-[26px] font-black leading-tight md:text-[32px]">
                    {place.name_zh}
                  </span>
                  <span className="text-sm font-bold md:text-lg">{place.name_ko}</span>
                  <ChainNote target={target} />
                  {place.short_desc && (
                    <span className="text-xs text-[color:var(--muted)] md:text-sm">{place.short_desc}</span>
                  )}
                </Link>
                <AmapOpenButton
                  place={target.place}
                  className="min-h-11 shrink-0 whitespace-nowrap rounded-xl bg-[color:var(--point-strong)] px-4 text-[15px] font-bold text-white transition hover:opacity-90 md:min-h-12 md:rounded-[14px] md:px-5"
                >
                  <MapButtonLabel target={target} />
                </AmapOpenButton>
              </li>
            );
          })}
        </ol>
      </section>
    </main>
  );
}
