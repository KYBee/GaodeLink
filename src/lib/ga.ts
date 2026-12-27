// 구글 애널리틱스. 측정 ID와 켜는 날이 맞고(features.ga), 이 브라우저가 '허용'을 고른 뒤에만 구글 태그를 불러온다.
// 고르기 전이나 거절했을 때는 구글에 요청을 하나도 보내지 않고 쿠키도 만들지 않는다.
// 보내는 주소·제목·리퍼러는 허용 목록으로 정리한 값을 모든 이벤트에 직접 넣는다. 구글이 화면에서 스스로 읽지 않게 한다.
// 검색어, 리스트 이름·장소, 짧은 링크 경로, 로그인 결과, 정해진 것 밖의 utm 값은 보내지 않는다.
import { readConsent, writeConsent, type AnalyticsChoice } from "./analyticsConsent";
import { CATEGORIES, REGIONS } from "./constants";
import { features } from "./features";
import type { SafeParams, TrackEvent } from "./measure";

type Gtag = (...args: unknown[]) => void;
declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

/** _ga 쿠키 만료(60일, 초) */
export const GA_COOKIE_SECONDS = 60 * 24 * 60 * 60;

/** 처음 불러올 때의 동의 값. 광고 저장·맞춤은 늘 끈다. */
export const GA_CONSENT_DEFAULT = {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "granted",
} as const;

/** 설정. 화면 조회는 직접 보내고, 구글 신호·광고 맞춤은 끈다. */
export const GA_CONFIG = {
  send_page_view: false,
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
  cookie_expires: GA_COOKIE_SECONDS,
} as const;

/** 모든 이벤트에 직접 넣는 화면 값 */
export interface GaPage {
  page_location: string;
  page_title: string;
  page_referrer: string;
}

const REGION_IDS = new Set<string>(REGIONS.map((region) => region.id));
const CATEGORY_IDS = new Set<string>(CATEGORIES.map((category) => category.id));
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign"] as const;
const UTM_VALUE = /^[a-z0-9_-]{1,40}$/;

/** 한 단어 경로와 그 제목. 제목은 화면의 document.title 대신 쓴다(리스트 이름이 들어갈 수 있어서). */
const SINGLE: Record<string, string> = {
  search: "검색",
  list: "리스트",
  privacy: "개인정보 처리방침",
  guide: "고덕지도 사용법",
  phrases: "급할 때 쓰는 중국어",
  show: "보여주기",
  go: "지도 열기",
  "amap-app": "고덕지도 앱",
  "arrival-card": "입국신고서",
  blog: "블로그",
  cardnews: "카드뉴스",
  stats: "운영자 숫자",
  s: "짧은 공유 링크",
};

const OTHER = { path: "/other", title: "기타" };

/**
 * 경로를 보내도 되는 모양으로 바꾼다. 허용한 경로가 아니면 /other.
 * 짧은 링크(/s/…)는 /s 로만, 검색·리스트는 경로만 남는다(물음표 뒤는 따로 거른다).
 */
export function gaRoute(pathname: string): { path: string; title: string } {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return { path: "/", title: "홈" };
  const [first, second, third] = parts;
  if (first === "s") return { path: "/s", title: SINGLE.s };
  if (parts.length === 1) {
    if (SINGLE[first]) return { path: `/${first}`, title: SINGLE[first] };
    if (REGION_IDS.has(first)) return { path: `/${first}`, title: "도시" };
    return OTHER;
  }
  if (parts.length === 2) {
    if ((first === "blog" || first === "cardnews") && SLUG.test(second))
      return { path: `/${first}/${second}`, title: first === "blog" ? "블로그 글" : "카드뉴스 상세" };
    if (first === "place" && SLUG.test(second)) return { path: `/place/${second}`, title: "장소 상세" };
    if (REGION_IDS.has(first) && CATEGORY_IDS.has(second)) return { path: `/${first}/${second}`, title: "도시 장소 목록" };
    return OTHER;
  }
  if (parts.length === 3 && REGION_IDS.has(first) && SLUG.test(third)) {
    if (second === "place") return { path: `/${first}/place/${third}`, title: "장소 상세" };
    if (second === "bundle") return { path: `/${first}/bundle/${third}`, title: "묶음" };
  }
  return OTHER;
}

function parse(href: string, base?: string): URL | null {
  try {
    const url = new URL(href, base);
    return url.protocol === "http:" || url.protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}

/** 보낼 주소와 제목. 출처 + 허용한 경로 + 정해진 utm 세 가지(값도 짧은 영문·숫자만). */
export function gaLocation(href: string): { location: string; title: string } | null {
  const url = parse(href);
  if (!url) return null;
  const route = gaRoute(url.pathname);
  const query = new URLSearchParams();
  for (const key of UTM_KEYS) {
    const value = url.searchParams.get(key)?.trim().toLowerCase();
    if (value && UTM_VALUE.test(value)) query.set(key, value);
  }
  const search = query.toString();
  return { location: `${url.origin}${route.path}${search ? `?${search}` : ""}`, title: route.title };
}

/** 리퍼러. 이 사이트 안이면 주소와 같은 방법으로 정리하고, 밖이면 출처(https://…)만 남긴다. */
export function gaReferrer(referrer: string, siteOrigin: string): string {
  if (!referrer) return "";
  const url = parse(referrer);
  if (!url) return "";
  if (url.origin === siteOrigin) return gaLocation(url.href)?.location ?? "";
  return url.origin;
}

/** 화면 조회를 보내는 주소인지. 운영자 숫자 화면, 받은 리스트(/list?p=), 짧은 링크는 보내지 않는다. */
export function sendsPageView(href: string): boolean {
  const url = parse(href);
  if (!url) return false;
  const path = gaRoute(url.pathname).path;
  if (path === "/stats" || path === "/s") return false;
  return !(path === "/list" && url.searchParams.has("p"));
}

/** 이 화면에서 쓰는 화면 값. 정리한 주소가 바뀔 때만 새로 만들고, 그때 앞 화면이 리퍼러가 된다. */
let current: GaPage | null = null;
/** 화면 조회를 이미 보낸 화면 값(같은 화면에 두 번 보내지 않게) */
let viewed: GaPage | null = null;
/** 불러온 측정 ID */
let loadedId: string | null = null;

function currentPage(): GaPage | null {
  const here = gaLocation(window.location.href);
  if (!here) return null;
  if (current?.page_location === here.location) return current;
  const referrer = current ? current.page_location : gaReferrer(document.referrer, window.location.origin);
  current = { page_location: here.location, page_title: here.title, page_referrer: referrer };
  return current;
}

/** 지금 보내도 되면 측정 ID, 아니면 null. 부를 때마다 동의를 다시 읽어 끄면 바로 멈춘다. */
function activeId(): string | null {
  const ga = features.ga();
  if (!ga || readConsent() !== "granted") return null;
  return ga.id;
}

/** 구글 태그를 불러온다. 허용한 뒤에만 부른다. */
function load(id: string, page: GaPage): Gtag {
  window[`ga-disable-${id}`] = false;
  if (loadedId === id && window.gtag) {
    window.gtag("consent", "update", { analytics_storage: "granted" });
    return window.gtag;
  }
  window.dataLayer = window.dataLayer ?? [];
  // 구글 태그는 배열이 아니라 arguments 그대로 넣어야 알아본다.
  const gtag: Gtag = function () {
    window.dataLayer?.push(arguments);
  };
  window.gtag = gtag;
  gtag("consent", "default", { ...GA_CONSENT_DEFAULT });
  gtag("js", new Date());
  gtag("config", id, { ...GA_CONFIG, ...page });
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
  loadedId = id;
  return gtag;
}

/** 지금 화면의 조회를 보낸다. 화면이 바뀔 때와 허용했을 때 부른다. 같은 화면에는 한 번만. */
export function gaPageView(): void {
  try {
    const id = activeId();
    if (!id || !sendsPageView(window.location.href)) return;
    const page = currentPage();
    if (!page || viewed === page) return;
    viewed = page;
    load(id, page)("event", "page_view", { ...page });
  } catch {
    // 보내지 못해도 화면은 그대로다.
  }
}

/** measure.ts 가 부른다. 방문(visit)은 화면 조회로 대신하므로 보내지 않는다. */
export function gaEvent(event: TrackEvent, params: SafeParams): void {
  if (event === "visit") return;
  const id = activeId();
  if (!id) return;
  const page = currentPage();
  if (!page) return;
  load(id, page)("event", event, { ...params, ...page });
}

/** 이 사이트 주소와 그 위 도메인들. _ga 쿠키가 어느 쪽에 생겼든 지우려고 쓴다. */
export function cookieDomains(hostname: string): string[] {
  if (!hostname || /^[\d.]+$/.test(hostname) || hostname.includes(":")) return [];
  const labels = hostname.split(".");
  const domains: string[] = [];
  for (let i = 0; i < labels.length - 1; i += 1) {
    const domain = labels.slice(i).join(".");
    domains.push(domain, `.${domain}`);
  }
  return domains;
}

/** _ga, _ga_* 쿠키를 지금 주소와 위 도메인에서 지운다. */
export function deleteGaCookies(): void {
  const names = document.cookie
    .split(";")
    .map((part) => part.split("=")[0].trim())
    .filter((name) => name === "_ga" || name.startsWith("_ga_"));
  const gone = "Thu, 01 Jan 1970 00:00:00 GMT";
  for (const name of new Set(names)) {
    document.cookie = `${name}=; expires=${gone}; max-age=0; path=/`;
    for (const domain of cookieDomains(window.location.hostname))
      document.cookie = `${name}=; expires=${gone}; max-age=0; path=/; domain=${domain}`;
  }
}

/** 보내기를 바로 멈추고 분석 쿠키를 지운다. */
function stop(): void {
  const ga = features.ga();
  if (ga) window[`ga-disable-${ga.id}`] = true;
  if (loadedId && window.gtag) window.gtag("consent", "update", { analytics_storage: "denied" });
  viewed = null;
  deleteGaCookies();
}

/** 안내나 처리방침의 '분석 설정'에서 고른 값을 적고 따른다. */
export function chooseAnalytics(choice: AnalyticsChoice): void {
  try {
    writeConsent(choice);
    if (choice === "denied") stop();
    else gaPageView();
  } catch {
    // 적지 못해도 화면은 그대로다.
  }
}
