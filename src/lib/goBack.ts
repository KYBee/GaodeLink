/**
 * 이전 화면으로 돌아간다. 링크를 새 탭으로 바로 열어 돌아갈 곳이 없으면 대신 fallback 주소로 간다.
 * (새 탭에서 history.back() 은 아무것도 하지 않거나 빈 화면으로 나간다.)
 */
/** 보여주기 화면을 연 장소 주소(ShowLink 가 적는다). 사이트 안에서 옮겨 다니면 document.referrer 가 비어서 따로 적는다. */
export const SHOW_FROM_KEY = "gaodelink:show-from";

function cameFromShowLink(): boolean {
  try {
    const from = window.sessionStorage.getItem(SHOW_FROM_KEY);
    window.sessionStorage.removeItem(SHOW_FROM_KEY);
    return Boolean(from);
  } catch {
    return false;
  }
}

export function goBackOr(fallback: string): void {
  const cameFromHere =
    cameFromShowLink() || (document.referrer !== "" && new URL(document.referrer).origin === window.location.origin);
  if (window.history.length > 1 && cameFromHere) {
    window.history.back();
    return;
  }
  window.location.assign(fallback);
}
