// 구글 애널리틱스. 측정 ID와 켜는 날을 둘 다 넣어야만 불러온다. 없으면 구글에 아무것도 보내지 않는다.
import { hasOpened, parseOpenDate } from "./openDate";

const rawId = process.env.NEXT_PUBLIC_GA_ID?.trim() ?? "";
const from = parseOpenDate(process.env.NEXT_PUBLIC_GA_FROM);
export const GA_ID = /^G-[A-Z0-9]+$/.test(rawId) && from ? rawId : "";
export const GA_FROM = GA_ID ? from : null;

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
  }
}

/**
 * 구글에 보낼 주소. 공유 링크의 리스트 이름과 장소, 검색어, 로그인 결과는 떼고 광고 표시(utm_…)만 남긴다.
 * 받은 리스트 화면은 보내지 않는다(null).
 */
export function pageForGa(href: string): string | null {
  const url = new URL(href);
  if (url.pathname === "/stats" || (url.pathname === "/list" && url.searchParams.has("p"))) return null;
  const clean = new URL(url.pathname, url.origin);
  url.searchParams.forEach((value, key) => {
    if (/^utm_[a-z]+$/.test(key)) clean.searchParams.set(key, value);
  });
  return clean.toString();
}

function load(): Gtag {
  if (window.gtag) return window.gtag;
  window.dataLayer = window.dataLayer ?? [];
  // 구글 태그는 배열이 아니라 arguments 그대로 넣어야 알아본다.
  const gtag: Gtag = function () {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer?.push(arguments);
  };
  window.gtag = gtag;
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
  gtag("js", new Date());
  gtag("set", { allow_google_signals: false, allow_ad_personalization_signals: false });
  gtag("config", GA_ID, { send_page_view: false });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(script);
  return gtag;
}

export function sendPageView(): void {
  if (!GA_ID || !hasOpened(GA_FROM, Date.now())) return;
  const page = pageForGa(window.location.href);
  if (!page) return;
  const gtag = load();
  gtag("set", { page_location: page });
  gtag("event", "page_view");
}

/** 리스트를 공유한 횟수. 무엇을 공유했는지는 보내지 않는다. */
export function sendShareEvent(): void {
  window.gtag?.("event", "share", { content_type: "list" });
}
