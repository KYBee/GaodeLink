/**
 * 이전 화면으로 돌아간다. 링크를 새 탭으로 바로 열어 돌아갈 곳이 없으면 대신 fallback 주소로 간다.
 * (새 탭에서 history.back() 은 아무것도 하지 않거나 빈 화면으로 나간다.)
 */
export function goBackOr(fallback: string): void {
  const cameFromHere = document.referrer !== "" && new URL(document.referrer).origin === window.location.origin;
  if (window.history.length > 1 && cameFromHere) {
    window.history.back();
    return;
  }
  window.location.assign(fallback);
}
