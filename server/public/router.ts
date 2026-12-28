// /api/* 요청을 나눈다. /api/public/* 은 쿠키를 읽지 않는 공개 API, /api/stats 는 운영자 숫자,
// 나머지는 지금까지처럼 계정 API(server/account/router.ts)로 간다.
import { readConfig, type AccountEnv, type Deps } from "../account/config";
import { handleAccountRequest } from "../account/router";
import { fail, isMissingTable, logCode } from "./http";
import { PUBLIC_ROUTES } from "./routes";
import { handleStats } from "./stats";

export const PUBLIC_PREFIX = "/api/public/";

export function handleApiRequest(request: Request, env: AccountEnv, deps: Deps): Promise<Response> {
  const path = new URL(request.url).pathname;
  if (path.startsWith(PUBLIC_PREFIX)) return handlePublicRequest(request, env, deps);
  if (path === "/api/stats") return handleStats(request, env, deps);
  return handleAccountRequest(request, env, deps);
}

/** 로그인 스위치(NEXT_PUBLIC_ACCOUNT_PROVIDERS)와 상관없이 DB 와 APP_ORIGIN 만 있으면 동작한다. */
export async function handlePublicRequest(request: Request, env: AccountEnv, deps: Deps): Promise<Response> {
  const config = readConfig(env);
  if (!config) return fail("not_found");
  const url = new URL(request.url);
  // 배포마다 생기는 다른 주소에서는 받지 않는다. 계정 API와 같다.
  if (url.origin !== config.appOrigin) return fail("not_found");
  const route = `${request.method} ${url.pathname}`;
  if (!Object.hasOwn(PUBLIC_ROUTES, route)) return fail("not_found");
  try {
    return await PUBLIC_ROUTES[route](request, { config, deps, url });
  } catch (error) {
    const missing = isMissingTable(error);
    logCode("failed", url.pathname.slice(PUBLIC_PREFIX.length), missing ? "db_no_table" : "unexpected");
    return fail(missing ? "not_ready" : "server_error");
  }
}
