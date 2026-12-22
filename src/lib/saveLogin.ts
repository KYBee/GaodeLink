// 담기에 로그인을 받기로 했을 때, 담으려던 장소를 안내 창(SaveLoginDialog)에 넘긴다.
const SAVE_LOGIN_EVENT = "gaodelink:save-login";

export function askLoginToSave(keys: string[]): void {
  window.dispatchEvent(new CustomEvent(SAVE_LOGIN_EVENT, { detail: keys }));
}

export function subscribeSaveLogin(onAsk: (keys: string[]) => void): () => void {
  const listener = (event: Event) => onAsk((event as CustomEvent<string[]>).detail);
  window.addEventListener(SAVE_LOGIN_EVENT, listener);
  return () => window.removeEventListener(SAVE_LOGIN_EVENT, listener);
}
