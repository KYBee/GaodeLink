import { isAccountProvider } from "../../src/lib/account";
import { readConfig, type AccountConfig, type AccountEnv, type Deps } from "./config";
import { clearCookie, SESSION_COOKIE } from "./cookies";
import { deleteAccount } from "./deletion";
import { backToList, fail, json, logCode, parseJsonObject, readText, redirect } from "./http";
import { handleKakaoUnlinkWebhook } from "./kakao";
import { LIST_BODY_MAX_BYTES, readList, saveList } from "./lists";
import { cancelSignUp, finishLogin, signUp, startLogin } from "./oauth";
import { endSession, readSession, staleSessionCookies } from "./sessions";
import { addCount, readStats } from "../share/counts";
import { createShare } from "../share/shares";

const SMALL_BODY_MAX_BYTES = 1024;

function errorCode(error: unknown): string {
  // 표를 만들지 않은 것이 가장 흔한 설정 실수라 따로 알아볼 수 있게 남긴다. 나머지 메시지는 남기지 않는다.
  return error instanceof Error && error.message.includes("no such table") ? "db_no_table" : "unexpected";
}

/** /api/* 로 들어온 모든 요청. 주소 목록은 docs/11_ACCOUNT_DESIGN.md 4.1, docs/12_SHARE_AND_COUNTS.md 2장. */
export async function handleAccountRequest(request: Request, env: AccountEnv, deps: Deps): Promise<Response> {
  const config = readConfig(env);
  if (!config) return fail("not_found");
  const url = new URL(request.url);
  const login = /^\/api\/auth\/([a-z]+)\/(start|callback)$/.exec(url.pathname);
  try {
    return login
      ? await routeLogin(request, url, config, deps, login[1], login[2])
      : await routeApi(request, url, config, deps);
  } catch (error) {
    logCode("failed", login ? login[2] : url.pathname === "/api/list" ? "list" : "api", errorCode(error));
    return login ? backToList(config, "error") : fail("server_error");
  }
}

async function routeLogin(
  request: Request,
  url: URL,
  config: AccountConfig,
  deps: Deps,
  provider: string,
  step: string
): Promise<Response> {
  if (request.method !== "GET" || !isAccountProvider(provider)) return fail("not_found");
  const sameOrigin = url.origin === config.appOrigin;
  const open = config.login.providers.includes(provider);
  if (step === "callback") {
    if (!sameOrigin) return fail("not_found");
    // 로그인하러 간 사이에 멈췄다면 사람이 보고 있는 화면이라 /list 로 돌려보낸다.
    return open ? finishLogin(request, config, deps, provider) : backToList(config, "error");
  }
  if (!open) return fail("not_found");
  // 배포마다 생기는 다른 주소에서 누르면 로그인할 수 있는 주소로 보낸다.
  if (!sameOrigin) return redirect(`${config.appOrigin}/list`);
  return startLogin(config, deps, provider, url.searchParams.get("switch") === "1");
}

async function routeApi(request: Request, url: URL, config: AccountConfig, deps: Deps): Promise<Response> {
  if (url.origin !== config.appOrigin) return fail("not_found");
  const route = `${request.method} ${url.pathname}`;

  if (route === "POST /api/webhooks/kakao/unlink") return handleKakaoUnlinkWebhook(request, config);
  if (route === "GET /api/me") {
    const session = await readSession(config, request, deps.now());
    const list = session && (await readList(config.db, session.user.id));
    if (!session || !list) return json({ user: null }, staleSessionCookies(request));
    return json({ user: { id: session.user.id, provider: session.user.provider }, list }, session.cookies);
  }

  if (route === "GET /api/stats") {
    const session = await readSession(config, request, deps.now());
    return session ? readStats(config, session, deps.now()) : fail("signed_out", {}, staleSessionCookies(request));
  }

  const known = [
    "POST /api/share",
    "POST /api/count",
    "POST /api/auth/signup",
    "POST /api/auth/signup/cancel",
    "POST /api/auth/logout",
    "PUT /api/list",
    "POST /api/account/delete",
  ];
  if (!known.includes(route)) return fail("not_found");
  if (route === "POST /api/auth/signup" && config.login.providers.length === 0) return fail("not_found");

  // 다른 사이트가 이 사람의 쿠키로 저장이나 탈퇴를 시키지 못하게 한다.
  if (request.headers.get("Origin") !== config.appOrigin) return fail("bad_origin");
  const type = (request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return fail("bad_request");
  const sendsList = route === "PUT /api/list" || route === "POST /api/share";
  const text = await readText(request, sendsList ? LIST_BODY_MAX_BYTES : SMALL_BODY_MAX_BYTES);
  if (text === null) return fail("too_large");
  const body = parseJsonObject(text);
  if (!body) return fail("bad_request");

  // 로그인하지 않아도 되는 두 가지
  if (route === "POST /api/share") return createShare(config, deps, body);
  if (route === "POST /api/count") return addCount(config.db, body, deps.now());
  if (route === "POST /api/auth/signup") return signUp(request, config, deps, body);
  if (route === "POST /api/auth/signup/cancel") return cancelSignUp(request, config, deps);
  if (route === "POST /api/auth/logout") {
    const statements = await endSession(config.db, request);
    if (statements.length > 0) await config.db.batch(statements);
    return json({ ok: true }, [clearCookie(SESSION_COOKIE)]);
  }

  const session = await readSession(config, request, deps.now());
  if (!session) return fail("signed_out", {}, staleSessionCookies(request));
  return route === "PUT /api/list"
    ? saveList(config.db, session, body, deps.now())
    : deleteAccount(config, deps, session.user, body);
}
