// __Host- 로 시작하면 다른 주소(미리보기 등)가 이 쿠키를 심을 수 없다.
export const OAUTH_COOKIE = "__Host-gl_oauth";
export const SIGNUP_COOKIE = "__Host-gl_signup";
export const SESSION_COOKIE = "__Host-gl_session";

// 카카오에서 돌아오는 요청에 실려야 해서 SameSite 는 Strict 가 아니라 Lax 다.
const ATTRIBUTES = "Path=/; Secure; HttpOnly; SameSite=Lax";

export function setCookie(name: string, value: string, maxAgeMs: number): string {
  return `${name}=${value}; Max-Age=${Math.floor(maxAgeMs / 1000)}; ${ATTRIBUTES}`;
}

export function clearCookie(name: string): string {
  return `${name}=; Max-Age=0; ${ATTRIBUTES}`;
}

export function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get("Cookie") ?? "").split(";")) {
    const split = part.indexOf("=");
    if (split > 0 && part.slice(0, split).trim() === name) return part.slice(split + 1).trim();
  }
  return null;
}
