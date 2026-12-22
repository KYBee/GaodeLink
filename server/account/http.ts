import type { AccountConfig } from "./config";

const STATUS = {
  bad_request: 400,
  signed_out: 401,
  signup_expired: 401,
  bad_origin: 403,
  not_found: 404,
  conflict: 409,
  too_large: 413,
  too_many_writes: 429,
  server_error: 500,
  provider_failed: 502,
} as const;

export type ErrorCode = keyof typeof STATUS;

/** 화면(/list)이 안내 문구로 바꾸는 값. */
export type LoginResult = "ok" | "new" | "cancel" | "expired" | "error";

function headers(cookies: string[]): Headers {
  const result = new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  for (const cookie of cookies) result.append("Set-Cookie", cookie);
  return result;
}

export function json(body: unknown, cookies: string[] = [], status = 200): Response {
  const head = headers(cookies);
  head.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status, headers: head });
}

export function fail(code: ErrorCode, extra: Record<string, unknown> = {}, cookies: string[] = []): Response {
  return json({ error: code, ...extra }, cookies, STATUS[code]);
}

export function redirect(location: string, cookies: string[] = []): Response {
  const head = headers(cookies);
  head.set("Location", location);
  return new Response(null, { status: 302, headers: head });
}

/** 로그인 뒤에 가는 곳은 늘 /list 다. 다른 주소를 받아 쓰지 않는다. */
export function backToList(config: AccountConfig, login: LoginResult, cookies: string[] = []): Response {
  return redirect(`${config.appOrigin}/list?login=${login}`, cookies);
}

/** 본문을 maxBytes 까지만 읽는다. 넘으면 null. */
export async function readText(request: Request, maxBytes: number): Promise<string | null> {
  if (Number(request.headers.get("Content-Length") ?? 0) > maxBytes) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, { stream: true });
  }
}

export function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/** 기록에는 정해 둔 코드만 남긴다. 회원번호, 쿠키, 토큰, 리스트 내용은 넘기지 않는다. */
export function logCode(...codes: string[]): void {
  console.log(["account", ...codes].join(" "));
}
