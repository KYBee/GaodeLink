// 사파리·크롬으로 옮기기: 인스타그램·카카오톡 같은 앱 안의 화면과 사파리·크롬은 저장 공간이 따로라서,
// 보고 있는 리스트를 긴 링크(…&carry=1)로 복사해 다른 브라우저에서 열게 한다.
// 짧은 링크는 만들지 않는다(carry=1 이 사라지고 하루 한도를 쓴다). 서버도 쓰지 않는다.
import { isAndroidUserAgent, isIosUserAgent } from "./amap";
import { MY_LIST_MAX, SHARE_PARAM, buildShareUrl, decodeShare, type AddManyResult } from "./mylist";

export const CARRY_PARAM = "carry";

/** 옮기기 링크. 공유 링크(/list?p=…&n=…)에 carry=1 을 더한다. */
export function buildCarryUrl(origin: string, keys: string[], name = ""): string {
  const url = new URL(buildShareUrl(origin, keys, name));
  url.searchParams.set(CARRY_PARAM, "1");
  return url.toString();
}

/**
 * /list 를 어떻게 열었는지. carry: 내가 다른 브라우저에서 옮겨 온 리스트, shared: 받은 공유 링크, own: 내 리스트.
 * 옮겨 온 리스트는 공유도 받은 링크 열기도 아니라서 숫자를 셀 때 빼야 한다.
 */
export function listOpenKind(search: string | URLSearchParams): "carry" | "shared" | "own" {
  const params = typeof search === "string" ? new URLSearchParams(search) : search;
  if (decodeShare(params.get(SHARE_PARAM)).length === 0) return "own";
  return params.get(CARRY_PARAM) === "1" ? "carry" : "shared";
}

/** 이 주소가 옮기기 링크인지. 주소가 아니거나 /list 가 아니면 false. */
export function isCarryUrl(url: string | URL): boolean {
  try {
    const parsed = typeof url === "string" ? new URL(url, "https://gaodelink.invalid") : url;
    return parsed.pathname.replace(/\/+$/, "") === "/list" && listOpenKind(parsed.searchParams) === "carry";
  } catch {
    return false;
  }
}

/** 붙여 넣을 브라우저. 아이폰은 사파리, 안드로이드는 크롬, 그 밖에는 둘 다 적는다. */
export function targetBrowserName(userAgent: string): string {
  if (isIosUserAgent(userAgent)) return "사파리";
  if (isAndroidUserAgent(userAgent)) return "크롬";
  return "사파리나 크롬";
}

/** 지금 열린 앱 이름. 모르는 앱이면 "이 앱". isInAppBrowser 가 true 일 때만 쓴다. */
export function inAppName(userAgent: string): string {
  if (/Instagram/.test(userAgent)) return "인스타그램";
  if (/KAKAOTALK/.test(userAgent)) return "카카오톡";
  if (/NAVER\(inapp/.test(userAgent)) return "네이버 앱";
  if (/FBAN|FBAV/.test(userAgent)) return "페이스북";
  if (/Line\//.test(userAgent)) return "라인";
  return "이 앱";
}

/** 옮겨 온 리스트를 저장한 결과 문장. */
export function carrySaveMessage(result: AddManyResult): string {
  if (result.failed) return "이 브라우저가 저장을 막았어요. 사생활 보호 모드라면 끄고 다시 눌러 주세요.";
  const parts: string[] = [];
  if (result.added > 0) parts.push(`${result.added}곳을 이 브라우저에 저장했어요.`);
  if (result.already > 0)
    parts.push(result.added > 0 || result.overflow > 0 ? `이미 있던 ${result.already}곳은 그대로 두었어요.` : "모두 이미 이 브라우저에 있어요.");
  if (result.overflow > 0) parts.push(`리스트는 ${MY_LIST_MAX}곳까지라 ${result.overflow}곳은 저장하지 못했어요.`);
  return parts.join(" ") || "저장할 곳이 없어요.";
}
