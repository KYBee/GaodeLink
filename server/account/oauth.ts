import { isAccountProvider, type AccountProvider } from "../../src/lib/account";
import type { AccountConfig, Deps } from "./config";
import { clearCookie, OAUTH_COOKIE, readCookie, setCookie, SIGNUP_COOKIE } from "./cookies";
import { decodeJson, encodeJson, hmacSha256, randomToken, sameSecret, sha256 } from "./crypto";
import { cleanUpOldAccounts, findUserId } from "./deletion";
import { backToList, fail, json, logCode, parseJsonObject, redirect } from "./http";
import { PROVIDERS } from "./providers";
import { endSession, newSessionToken, SESSION_MS, signIn } from "./sessions";

const STEP_MS = 10 * 60 * 1000;
const TIMEOUT_MS = 5000;

function callbackUrl(config: AccountConfig, provider: AccountProvider): string {
  return `${config.appOrigin}/api/auth/${provider}/callback`;
}

export async function startLogin(
  config: AccountConfig,
  deps: Deps,
  provider: AccountProvider,
  switchAccount: boolean
): Promise<Response> {
  const spec = PROVIDERS[provider];
  const missing = spec.required.filter((name) => !config.env[name]);
  if (missing.length > 0) {
    logCode("config_missing", ...missing);
    return backToList(config, "error");
  }

  const state = randomToken();
  const nonce = randomToken();
  const verifier = randomToken();
  const url = new URL(spec.authorizeUrl);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: config.env[spec.clientId] ?? "",
    redirect_uri: callbackUrl(config, provider),
    scope: spec.scope,
    state,
    nonce,
    code_challenge: await sha256(verifier),
    code_challenge_method: "S256",
    ...(switchAccount ? { prompt: spec.switchPrompt } : {}),
  }).toString();

  const memo = encodeJson({ provider, state, nonce, verifier, expires: deps.now() + STEP_MS });
  return redirect(url.toString(), [setCookie(OAUTH_COOKIE, memo, STEP_MS)]);
}

/** 제공사에서 회원번호를 받아 온다. 실패하면 기록에 남길 코드를 돌려준다. 토큰은 이 함수 밖으로 나가지 않는다. */
async function fetchProviderUserId(
  config: AccountConfig,
  deps: Deps,
  provider: AccountProvider,
  code: string,
  nonce: string,
  verifier: string
): Promise<{ id: string } | { failed: string }> {
  const spec = PROVIDERS[provider];
  const clientId = config.env[spec.clientId] ?? "";
  let status: number;
  let body: Record<string, unknown> | null;
  try {
    // 인가 코드는 한 번 쓰면 끝나는 값이라 다시 시도하지 않는다.
    const response = await deps.fetch(spec.tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: clientId,
        client_secret: config.env[spec.clientSecret] ?? "",
        redirect_uri: callbackUrl(config, provider),
        code,
        code_verifier: verifier,
      }).toString(),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    status = response.status;
    body = parseJsonObject(await response.text());
  } catch {
    return { failed: "token_no_answer" };
  }
  if (status !== 200) {
    // KOE 로 시작하는 카카오 오류 번호는 설정이 틀린 곳을 알려 주고 개인정보가 아니다.
    const detail = typeof body?.error_code === "string" && /^KOE\d{1,4}$/.test(body.error_code) ? body.error_code : "";
    return { failed: `token_${status}${detail ? ` ${detail}` : ""}` };
  }

  // 브라우저를 거치지 않고 토큰 주소에서 HTTPS 로 직접 받은 값이라 서명은 따로 검사하지 않는다.
  const idToken = typeof body?.id_token === "string" ? body.id_token : "";
  const claims = decodeJson(idToken.split(".")[1] ?? "");
  if (!claims) return { failed: "id_token_missing" };
  if (typeof claims.iss !== "string" || !spec.issuers.includes(claims.iss)) return { failed: "id_token_iss" };
  if (claims.aud !== clientId) return { failed: "id_token_aud" };
  if (typeof claims.exp !== "number" || claims.exp * 1000 <= deps.now()) return { failed: "id_token_exp" };
  if (claims.nonce !== nonce) return { failed: "id_token_nonce" };
  if (typeof claims.sub !== "string" || claims.sub.length < 1 || claims.sub.length > 255) {
    return { failed: "id_token_sub" };
  }
  return { id: claims.sub };
}

export async function finishLogin(
  request: Request,
  config: AccountConfig,
  deps: Deps,
  provider: AccountProvider
): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const memo = decodeJson(readCookie(request, OAUTH_COOKIE) ?? "");
  const cleared = clearCookie(OAUTH_COOKIE);

  if (
    !memo ||
    memo.provider !== provider ||
    typeof memo.expires !== "number" ||
    memo.expires <= deps.now() ||
    typeof memo.state !== "string" ||
    typeof memo.nonce !== "string" ||
    typeof memo.verifier !== "string" ||
    !(await sameSecret(memo.state, params.get("state") ?? ""))
  ) {
    return backToList(config, "expired", [cleared]);
  }

  const error = params.get("error");
  if (error === "access_denied") return backToList(config, "cancel", [cleared]);
  const code = params.get("code");
  if (error || !code) {
    logCode("login_failed", provider, "authorize");
    return backToList(config, "error", [cleared]);
  }

  const result = await fetchProviderUserId(config, deps, provider, code, memo.nonce, memo.verifier);
  if ("failed" in result) {
    logCode("login_failed", provider, result.failed);
    return backToList(config, "error", [cleared]);
  }

  const now = deps.now();
  const userId = await findUserId(config.db, provider, result.id);
  if (!userId) {
    // 가입을 확인하기 전에는 아무것도 저장하지 않는다.
    return backToList(config, "new", [cleared, await signupCookie(config, provider, result.id, now)]);
  }
  const cookie = await signIn(config.db, request, userId, now);
  deps.waitUntil(cleanUpOldAccounts(config, deps));
  return backToList(config, "ok", [cleared, clearCookie(SIGNUP_COOKIE), cookie]);
}

function signupSignature(config: AccountConfig, payload: string): Promise<string> {
  return hmacSha256(config.env.ACCOUNT_SECRET ?? "", `signup.v1.${payload}`);
}

/** 서명이 있어야 남의 회원번호를 지어내 가입하지 못한다. */
async function signupCookie(
  config: AccountConfig,
  provider: AccountProvider,
  providerUserId: string,
  now: number
): Promise<string> {
  const payload = encodeJson({ provider, sub: providerUserId, expires: now + STEP_MS });
  return setCookie(SIGNUP_COOKIE, `${payload}.${await signupSignature(config, payload)}`, STEP_MS);
}

async function readSignup(
  request: Request,
  config: AccountConfig,
  now: number
): Promise<{ provider: AccountProvider; providerUserId: string } | null> {
  const [payload, signature, ...rest] = (readCookie(request, SIGNUP_COOKIE) ?? "").split(".");
  if (!config.env.ACCOUNT_SECRET || !payload || !signature || rest.length > 0) return null;
  if (!(await sameSecret(signature, await signupSignature(config, payload)))) return null;
  const value = decodeJson(payload);
  if (!value || typeof value.expires !== "number" || value.expires <= now) return null;
  if (typeof value.provider !== "string" || !isAccountProvider(value.provider) || typeof value.sub !== "string") {
    return null;
  }
  return { provider: value.provider, providerUserId: value.sub };
}

export async function signUp(
  request: Request,
  config: AccountConfig,
  deps: Deps,
  body: Record<string, unknown>
): Promise<Response> {
  // 만 14세 이상이라고 직접 체크해야만 가입된다. 나이에 대해 저장하는 것은 없다.
  if (body.age14 !== true) return fail("bad_request");
  const now = deps.now();
  const signup = await readSignup(request, config, now);
  if (!signup) return fail("signup_expired", {}, [clearCookie(SIGNUP_COOKIE)]);
  if (!config.login.providers.includes(signup.provider)) return fail("not_found");

  const { db } = config;
  const { provider, providerUserId } = signup;
  const session = await newSessionToken();
  // 두 번 눌러도 회원과 리스트는 하나만 생긴다.
  await db.batch([
    ...(await endSession(db, request)),
    db
      .prepare(
        `INSERT INTO users (id, provider, provider_user_id, created_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?) ON CONFLICT (provider, provider_user_id) DO NOTHING`
      )
      .bind(crypto.randomUUID(), provider, providerUserId, now, now),
    db
      .prepare(
        `INSERT INTO lists (id, user_id, updated_at)
         SELECT ?, id, ? FROM users WHERE provider = ? AND provider_user_id = ?
         ON CONFLICT (user_id) DO NOTHING`
      )
      .bind(crypto.randomUUID(), now, provider, providerUserId),
    db
      .prepare(
        `INSERT INTO sessions (token_hash, user_id, created_at, expires_at)
         SELECT ?, id, ?, ? FROM users WHERE provider = ? AND provider_user_id = ?`
      )
      .bind(session.hash, now, now + SESSION_MS, provider, providerUserId),
  ]);
  return json({ ok: true }, [clearCookie(SIGNUP_COOKIE), session.cookie]);
}

/** 가입하지 않겠다고 하면 카카오에 남은 연결도 끊는다. 저장한 것이 없으니 실패해도 그대로 닫는다. */
export async function cancelSignUp(request: Request, config: AccountConfig, deps: Deps): Promise<Response> {
  const signup = await readSignup(request, config, deps.now());
  // 다른 탭에서 이미 가입했다면 그 회원의 연결을 끊으면 안 된다.
  if (signup && !(await findUserId(config.db, signup.provider, signup.providerUserId))) {
    await PROVIDERS[signup.provider].unlink(config, deps, signup.providerUserId);
  }
  return json({ ok: true }, [clearCookie(SIGNUP_COOKIE)]);
}
