import type { Metadata } from "next";

export const dynamic = "force-static";
export const metadata: Metadata = {
  title: "지도 열기 방식 시험",
  robots: { index: false, follow: false },
};

// 실제 폰에서 어떤 링크가 고덕지도 앱을 바로 여는지 눌러 보는 시험 화면. 운영에 넣지 않는다.
const KEYWORD = "豫园";
const CITY = "310000";
const q = encodeURIComponent(KEYWORD);
const WEB = `https://uri.amap.com/search?keyword=${q}&city=${CITY}&view=list&callnative=1&src=gaodelink`;

const VARIANTS: Array<{ id: string; label: string; href: string; newTab?: boolean }> = [
  { id: "1", label: "지금 방식 (새 탭)", href: WEB, newTab: true },
  { id: "2", label: "지금 주소, 같은 탭", href: WEB },
  { id: "3", label: "주소에서 view=list 빼기", href: `https://uri.amap.com/search?keyword=${q}&city=${CITY}&callnative=1&src=gaodelink` },
  { id: "4", label: "안드로이드 앱 주소 직접", href: `androidamap://poi?sourceApplication=gaodelink&keywords=${q}&dev=0` },
  { id: "5", label: "안드로이드 intent 방식", href: `intent://poi?sourceApplication=gaodelink&keywords=${q}&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "8", label: "5번 + 도시 붙이기: 上海 豫园", href: `intent://poi?sourceApplication=gaodelink&keywords=${encodeURIComponent("上海 豫园")}&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "9", label: "5번으로 체인점: 喜茶", href: `intent://poi?sourceApplication=gaodelink&keywords=${encodeURIComponent("喜茶")}&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "10", label: "5번 + 도시: 大连 喜茶", href: `intent://poi?sourceApplication=gaodelink&keywords=${encodeURIComponent("大连 喜茶")}&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "11", label: "붙여 쓰기: 大连喜茶", href: `intent://poi?sourceApplication=gaodelink&keywords=${encodeURIComponent("大连喜茶")}&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "12", label: "喜茶 + 대련 지도 범위 지정", href: `intent://poi?sourceApplication=gaodelink&keywords=${encodeURIComponent("喜茶")}&lat1=39.10&lon1=121.40&lat2=38.80&lon2=121.80&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "13", label: "붙여 쓰기: 大连喜鼎", href: `intent://poi?sourceApplication=gaodelink&keywords=${encodeURIComponent("大连喜鼎")}&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "14", label: "이름만: 喜鼎", href: `intent://poi?sourceApplication=gaodelink&keywords=${encodeURIComponent("喜鼎")}&dev=0#Intent;scheme=androidamap;package=com.autonavi.minimap;end` },
  { id: "6", label: "아이폰 앱 주소 (name)", href: `iosamap://poi?sourceApplication=gaodelink&name=${q}&dev=0` },
  { id: "7", label: "아이폰 앱 주소 (keywords)", href: `iosamap://poi?sourceApplication=gaodelink&keywords=${q}&dev=0` },
];

export default function AmapOpenLab() {
  return (
    <main className="container space-y-4 py-8">
      <h1 className="text-2xl font-black">지도 열기 방식 시험 · 豫园</h1>
      <p className="text-sm text-[color:var(--muted)]">
        번호를 하나씩 눌러 보고, 고덕지도 앱이 열려서 豫园 검색 결과가 나온 번호를 알려 주세요.
      </p>
      <ol className="space-y-3">
        {VARIANTS.map((variant) => (
          <li key={variant.id}>
            <a
              href={variant.href}
              {...(variant.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="flex min-h-14 items-center gap-3 rounded-2xl bg-[color:var(--point-strong)] px-5 text-base font-bold text-white"
            >
              <span className="text-xl font-black">{variant.id}</span>
              {variant.label}
            </a>
          </li>
        ))}
      </ol>
    </main>
  );
}
