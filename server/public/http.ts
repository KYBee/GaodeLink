// 공개 API(/api/public/*)의 응답과 본문 읽기. 쿠키를 읽지도 심지도 않는다.
import type { AccountConfig, Deps } from "../account/config";
import { parseJsonObject, readText } from "../account/http";

/** 공개 API 처리 함수가 받는 것. 로그인 상태는 들어 있지 않다. */
export interface PublicContext {
  config: AccountConfig;
  deps: Deps;
  url: URL;
}

export type PublicHandler = (request: Request, context: PublicContext) => Promise<Response>;

const STATUS = {
  bad_request: 400,
  bad_origin: 403,
  not_found: 404,
  too_large: 413,
  too_many: 429,
  server_error: 500,
  not_ready: 503,
} as const;

export type PublicErrorCode = keyof typeof STATUS;

function headers(): Headers {
  return new Headers({
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
}

export function json(body: unknown, status = 200): Response {
  const head = headers();
  head.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(body), { status, headers: head });
}

export function fail(code: PublicErrorCode): Response {
  return json({ error: code }, STATUS[code]);
}

export function noContent(): Response {
  return new Response(null, { status: 204, headers: headers() });
}

/**
 * 같은 출처에서 보낸 JSON 객체만 받는다. 아니면 돌려줄 응답.
 * 쿠키는 보지 않으므로 Origin 검사는 남의 사이트가 숫자를 부풀리는 것을 조금 어렵게 할 뿐이다.
 */
export async function readJsonBody(
  request: Request,
  appOrigin: string,
  maxBytes: number
): Promise<Record<string, unknown> | Response> {
  if (request.headers.get("Origin") !== appOrigin) return fail("bad_origin");
  const type = (request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return fail("bad_request");
  const text = await readText(request, maxBytes);
  if (text === null) return fail("too_large");
  return parseJsonObject(text) ?? fail("bad_request");
}

/** 표를 아직 만들지 않은 것이 가장 흔한 설정 실수라 따로 알아볼 수 있게 한다. */
export function isMissingTable(error: unknown): boolean {
  return error instanceof Error && error.message.includes("no such table");
}

/** 기록에는 정해 둔 코드만 남긴다. 요청 내용은 넘기지 않는다. */
export function logCode(...codes: string[]): void {
  console.log(["public", ...codes].join(" "));
}
