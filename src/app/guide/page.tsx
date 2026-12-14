import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { AMAP_ANDROID_PACKAGE, AMAP_IOS_APP_STORE_URL } from "@/lib/amap";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = buildPageMetadata({
  title: "고덕지도 사용법: 이 버튼만 알면 돼요",
  description:
    "중국 여행에서 고덕지도(高德地图) 앱으로 길찾기, 지하철·버스, 택시 호출을 하는 방법을 실제 화면과 함께 정리했습니다. 꼭 누르는 버튼의 중국어와 뜻.",
  path: "/guide",
});

const WORDS: Array<[string, string, string]> = [
  ["路线", "길찾기", "장소 화면 오른쪽 아래 파란 버튼"],
  ["导航", "내비게이션", "운전용. 여행 중에는 路线을 눌러요"],
  ["打车", "택시", "경로 화면 위쪽 탭"],
  ["公共交通", "버스·지하철", "경로 화면 위쪽 탭"],
  ["步行", "걸어서", "경로 화면 탭을 옆으로 밀면 나와요"],
  ["搜周边", "주변 검색", "근처 식당·편의점 찾기"],
  ["立即打车", "바로 호출", "누르면 실제로 택시가 불려요"],
  ["营业中", "영업 중", "已休息는 영업 끝"],
  ["分钟 · 公里 · 元", "분 · km · 위안", "걸리는 시간, 거리, 요금"],
  ["站", "정거장", "11站은 11정거장"],
];

function Shot({ src, alt, width, height }: { src: string; alt: string; width: number; height: number }) {
  return (
    // 정적 내보내기라 next/image 최적화를 쓰지 않는다.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading="lazy"
      className="h-auto w-full max-w-md rounded-2xl border border-[color:var(--ring)]/12"
    />
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-baseline gap-3 text-xl font-black tracking-tight">
        <span className="text-[color:var(--accent-text)]">{n}</span>
        {title}
      </h2>
      <div className="space-y-3 text-[15px] leading-relaxed md:text-base">{children}</div>
    </section>
  );
}

const ZH = "zh font-bold";

const STORE_LINK =
  "inline-flex min-h-12 items-center justify-center rounded-[14px] bg-[color:var(--point-strong)] px-5 text-[15px] font-bold text-white";

export default function GuidePage() {
  return (
    <main className="grid-overlay">
      <SiteHeader />
      <article className="container max-w-2xl space-y-10 py-8 md:py-12">
        <header className="space-y-3">
          <p className="text-sm font-bold text-[color:var(--accent-text)]">준비·실용</p>
          <h1 className="text-[28px] font-black leading-tight tracking-tight md:text-4xl">
            고덕지도 사용법: 이 버튼만 알면 돼요
          </h1>
          <p className="text-[15px] leading-relaxed text-[color:var(--muted)] md:text-base">
            고덕지도(<span lang="zh-CN" className="zh">高德地图</span>)는 중국에서 길찾기와 택시 호출에 가장 많이 쓰는
            앱이에요. 앱 언어를 한국어로 바꿀 수 있지만, 버튼이나 가게 이름은 중국어로 나오는 곳이 많아요.
            아래 화면은 중국어 상태로 찍은 것이라, 중국어로 떠도 어디를 누르면 되는지 알 수 있어요.
          </p>
          <p className="text-xs text-[color:var(--muted)]">2026년 12월 안드로이드 앱 화면 기준</p>
        </header>

        <Step n={1} title="앱을 먼저 설치해요">
          <p>
            고덕지도는 폰 브라우저에서는 검색 결과를 보여 주지 않아요. 갤럭시는 구글 플레이, 아이폰은
            앱스토어에서 ‘고덕지도’ 또는 ‘Amap’으로 검색해 설치해 주세요. 아래 버튼을 누르면 바로 설치 화면으로
            가요.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <a className={STORE_LINK} href={`https://play.google.com/store/apps/details?id=${AMAP_ANDROID_PACKAGE}`} target="_blank" rel="noopener noreferrer">
              안드로이드: 구글 플레이에서 받기
            </a>
            <a className={STORE_LINK} href={AMAP_IOS_APP_STORE_URL} target="_blank" rel="noopener noreferrer">
              아이폰: 앱스토어에서 받기
            </a>
          </div>
          <p>
            앱을 처음 열면 휴대폰 번호로 로그인하라는 창이 뜰 수 있어요. 창을 닫고 고덕링크에서 ‘지도
            열기’를 한 번 더 누르면 검색 결과가 나와요. 로그인하지 않아도 검색과 길찾기는 돼요.
          </p>
        </Step>

        <Step n={2} title="고덕링크에서 ‘지도 열기’를 눌러요">
          <p>
            한자를 입력하지 않아도 앱이 그 장소를 검색한 상태로 열려요. 체인점은 지점 목록이 나오니 가까운
            곳을 고르면 돼요. 이름 뒤 괄호 안이 지점 이름이에요.
          </p>
          <Shot src="/guide/chain.jpg" alt="고덕지도에서 헤이티를 검색했을 때 나오는 대련 지점 목록" width={720} height={545} />
          <p className="text-sm text-[color:var(--muted)]">
            <span lang="zh-CN" className={ZH}>已休息</span>는 지금 영업이 끝났다는 뜻이고,{" "}
            <span lang="zh-CN" className={ZH}>明日08:30营业</span>은 내일 8시 30분에 연다는 뜻이에요.
          </p>
        </Step>

        <Step n={3} title="장소 화면에서 路线(길찾기)을 눌러요">
          <p>
            장소를 누르면 맨 아래에 버튼 줄이 나와요. 오른쪽 파란 버튼{" "}
            <span lang="zh-CN" className={ZH}>路线</span>이 길찾기예요. 바로 옆 흰 버튼{" "}
            <span lang="zh-CN" className={ZH}>导航</span>은 운전용 내비게이션이라 헷갈리지 않게 주의하세요.
          </p>
          <Shot src="/guide/place-bar.jpg" alt="고덕지도 장소 화면 아래쪽 버튼 줄. 오른쪽 파란 버튼이 路线" width={720} height={123} />
        </Step>

        <Step n={4} title="위쪽 탭에서 이동 수단을 골라요">
          <p>
            경로 화면 맨 위에 출발지와 도착지가 있고, 그 아래 탭으로 이동 수단을 바꿔요.{" "}
            <span lang="zh-CN" className={ZH}>公共交通</span>은 버스·지하철,{" "}
            <span lang="zh-CN" className={ZH}>打车</span>는 택시예요. 탭을 옆으로 밀면{" "}
            <span lang="zh-CN" className={ZH}>步行</span>(걸어서)도 나와요.
          </p>
          <Shot src="/guide/route-tabs.jpg" alt="고덕지도 경로 화면 위쪽의 이동 수단 탭" width={720} height={216} />
        </Step>

        <Step n={5} title="버스·지하철: 시간과 요금을 봐요">
          <p>
            경로마다 걸리는 시간(<span lang="zh-CN" className={ZH}>分钟</span>), 걷는 거리, 정거장 수(
            <span lang="zh-CN" className={ZH}>站</span>), 요금(¥)이 한 줄로 나와요. 색깔 상자는 타는
            노선이에요.
          </p>
          <Shot src="/guide/transit.jpg" alt="고덕지도 대중교통 경로. 51분, 지하철 2호선과 1호선" width={720} height={353} />
          <p className="text-sm text-[color:var(--muted)]">
            빨간 글씨 <span lang="zh-CN" className={ZH}>不在运营时间内</span>은 지금은 운행 시간이 아니라는
            뜻이에요. 늦은 밤이나 이른 새벽에 볼 수 있어요.
          </p>
        </Step>

        <Step n={6} title="택시: 예상 요금을 보고 호출해요">
          <p>
            <span lang="zh-CN" className={ZH}>打车</span> 탭에서는 차종별 예상 요금(
            <span lang="zh-CN" className={ZH}>预估</span>)이 나와요. 맨 아래 파란 버튼{" "}
            <span lang="zh-CN" className={ZH}>立即打车</span>를 누르면 실제로 택시가 불리니, 요금을 확인한
            뒤에 누르세요.
          </p>
          <Shot src="/guide/taxi.jpg" alt="고덕지도 택시 화면. 차종별 예상 요금과 호출 버튼" width={720} height={603} />
        </Step>

        <section className="space-y-3">
          <h2 className="text-xl font-black tracking-tight">자주 보는 글자</h2>
          <div className="overflow-x-auto rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] px-4">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-[color:var(--muted)]">
                  <th scope="col" className="py-3 pr-3 font-bold">중국어</th>
                  <th scope="col" className="py-3 pr-3 font-bold">뜻</th>
                  <th scope="col" className="py-3 font-bold">어디서</th>
                </tr>
              </thead>
              <tbody>
                {WORDS.map(([zh, ko, where]) => (
                  <tr key={zh} className="border-t border-[color:var(--ring)]/12">
                    <th scope="row" lang="zh-CN" className="zh whitespace-nowrap py-3 pr-3 text-lg font-black">{zh}</th>
                    <td className="py-3 pr-3 font-bold">{ko}</td>
                    <td className="py-3 text-[color:var(--muted)]">{where}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <p>
          <Link
            href="/#regions"
            className="inline-flex min-h-12 items-center rounded-[14px] bg-[color:var(--point-strong)] px-5 text-base font-bold text-white"
          >
            도시 고르러 가기
          </Link>
        </p>
      </article>
    </main>
  );
}
