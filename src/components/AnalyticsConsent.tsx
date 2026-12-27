"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { readConsent, subscribeConsent, type AnalyticsConsent as Consent } from "@/lib/analyticsConsent";
import { features } from "@/lib/features";
import { chooseAnalytics } from "@/lib/ga";

/**
 * 자동 시험 브라우저(navigator.webdriver)에서는 안내를 띄우지 않는다. 화면 아래를 덮어 다른 화면 시험의 버튼을 가리지
 * 않게 하려는 것이다. 안내를 보려는 시험(tests/ga.e2e.ts)만 init script 로 이 값을 '1'로 적어 켠다.
 */
export const ANALYTICS_TEST_KEY = "gaodelink:analytics-test";

const BUTTON =
  "min-h-11 flex-1 rounded-xl border-[1.5px] border-[color:var(--ring)]/25 bg-[color:var(--field)] px-4 text-[15px] font-bold text-[color:var(--ink)] transition hover:border-[color:var(--point-strong)]/60";

function hiddenForAutomation(): boolean {
  try {
    return navigator.webdriver === true && window.localStorage.getItem(ANALYTICS_TEST_KEY) !== "1";
  } catch {
    return navigator.webdriver === true;
  }
}

const readAsk = (): boolean => features.ga() !== null && readConsent() === "unknown" && !hiddenForAutomation();
const readNoOnServer = () => false;

const isStats = (pathname: string | null) => (pathname ?? "").replace(/\/+$/, "") === "/stats";

/**
 * 화면 아래에 붙어 있는 다른 막대(예: 폰 장소 상세의 '지도 열기')의 높이. 안내를 그 위에 띄워 버튼을 가리지 않는다.
 * 화면 절반 가까이 덮는 것(열린 창 같은 것)은 막대로 보지 않는다.
 */
function bottomBarHeight(self: HTMLElement | null): number {
  const height = window.innerHeight;
  let top = height;
  for (const element of document.elementsFromPoint(window.innerWidth / 2, height - 2)) {
    if (self?.contains(element)) continue;
    for (let node: Element | null = element; node && node !== document.body; node = node.parentElement) {
      if (getComputedStyle(node).position === "fixed") {
        top = Math.min(top, node.getBoundingClientRect().top);
        break;
      }
    }
  }
  const bar = Math.max(0, height - top);
  return bar > height * 0.4 ? 0 : bar;
}

/** 처음 온 브라우저에 한 번 묻는 작은 안내. 허용·거절 중 하나를 고르면 다시 뜨지 않는다. */
export default function AnalyticsConsent() {
  const pathname = usePathname();
  const ask = useSyncExternalStore(subscribeConsent, readAsk, readNoOnServer);
  const box = useRef<HTMLDivElement>(null);
  // 아래 막대 높이. 재기 전(null)에는 엉뚱한 자리에 잠깐 보이지 않게 숨겨 둔다.
  const [lift, setLift] = useState<number | null>(null);
  const show = ask && !isStats(pathname);

  useEffect(() => {
    if (!show) return;
    const measure = () => setLift(bottomBarHeight(box.current));
    // 화면을 옮긴 뒤 아래 막대가 늦게 그려질 수 있어 몇 번 더 잰다.
    const timers = [0, 300, 1000].map((delay) => window.setTimeout(measure, delay));
    window.addEventListener("resize", measure);
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      window.removeEventListener("resize", measure);
    };
  }, [show, pathname]);

  if (!show) return null;
  const lifted = (lift ?? 0) > 0;
  return (
    <div
      ref={box}
      role="region"
      aria-label="방문 통계 동의"
      data-analytics-consent
      style={{ bottom: lift ?? 0, visibility: lift === null ? "hidden" : undefined }}
      className={`fixed inset-x-0 z-40 px-3 ${lifted ? "pb-2" : "pb-[calc(0.75rem+env(safe-area-inset-bottom))]"}`}
    >
      <div className="mx-auto flex max-w-2xl break-keep flex-col gap-2 rounded-2xl border border-[color:var(--ring)]/15 bg-[color:var(--card)] p-3 shadow-[0_8px_30px_rgba(0,0,0,0.18)] md:flex-row md:items-center md:gap-4">
        <p className="text-[13px] leading-snug text-[color:var(--body-text)] md:flex-1 md:text-sm">
          방문 통계를 위해 구글 애널리틱스를 써도 될까요? 허용하지 않아도 모든 기능을 똑같이 쓸 수 있어요.{" "}
          <Link href="/privacy#analytics-settings" className="font-bold text-[color:var(--ink)] underline underline-offset-2">
            처리방침
          </Link>
        </p>
        <div className="flex gap-2 md:w-56 md:shrink-0">
          <button type="button" className={BUTTON} onClick={() => chooseAnalytics("granted")}>
            허용
          </button>
          <button type="button" className={BUTTON} onClick={() => chooseAnalytics("denied")}>
            거절
          </button>
        </div>
      </div>
    </div>
  );
}

type Setting = Consent | "off" | "pending";
const readSetting = (): Setting => (features.ga() ? readConsent() : "off");
const readPendingOnServer = (): Setting => "pending";

const STATE_TEXT: Record<Consent, string> = {
  granted: "허용",
  denied: "거절",
  unknown: "아직 고르지 않음",
};

/** 처리방침의 '분석 설정'. 지금 고른 값을 보이고 바꾼다. 끄면 바로 멈추고 분석 쿠키를 지운다. */
export function AnalyticsSettings() {
  const setting = useSyncExternalStore(subscribeConsent, readSetting, readPendingOnServer);
  const [done, setDone] = useState("");

  // 정적 HTML과 첫 그림에서는 자리만 잡아 둔다. 켜졌는지는 브라우저의 날짜로 정해진다.
  if (setting === "pending") return <div className="min-h-24" aria-hidden />;
  if (setting === "off")
    return <p className="text-[color:var(--muted)]">지금은 구글 애널리틱스를 쓰지 않아 바꿀 것이 없습니다.</p>;

  const choose = (choice: "granted" | "denied") => {
    chooseAnalytics(choice);
    setDone(choice === "granted" ? "허용으로 바꿨습니다." : "거절로 바꿨습니다. 분석 쿠키를 지우고 보내기를 멈췄습니다.");
  };
  return (
    <div className="space-y-3 rounded-[20px] border border-[color:var(--ring)]/12 bg-[color:var(--card)] p-4">
      <p>
        구글 애널리틱스: <strong data-analytics-state={setting}>{STATE_TEXT[setting]}</strong>
      </p>
      <div className="flex flex-wrap gap-2">
        {setting !== "granted" && (
          <button type="button" className={`${BUTTON} max-w-48`} onClick={() => choose("granted")}>
            {setting === "denied" ? "허용으로 바꾸기" : "허용하기"}
          </button>
        )}
        {setting !== "denied" && (
          <button type="button" className={`${BUTTON} max-w-48`} onClick={() => choose("denied")}>
            {setting === "granted" ? "거절로 바꾸기" : "거절하기"}
          </button>
        )}
      </div>
      <p role="status" className="text-sm text-[color:var(--muted)]">
        {done}
      </p>
    </div>
  );
}
