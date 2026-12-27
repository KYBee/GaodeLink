// 시험에서만 쓴다. D1 대신 Node 에 들어 있는 SQLite 를 같은 모양으로 감싼다.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { AccountEnv, Deps } from "./config";
import { encodeJson } from "./crypto";
import type { Db, Statement } from "./db";
import { handleAccountRequest } from "./router";
import { openShare } from "../share/shares";

export const ORIGIN = "https://list.example";
export const START = Date.UTC(2026, 11, 22, 3, 0, 0);
export const ADMIN_KEY = "test-admin-key";
export const KAKAO_ID = "4000000001";

type Row = Record<string, unknown>;

export interface TestDb extends Db {
  rows(sql: string): Row[];
  exec(sql: string): void;
}

export function createTestDb(withTables = true): TestDb {
  // 번들러가 이름을 바꾸지 않게 require 로 부른다.
  const { DatabaseSync } = createRequire(import.meta.url)("node:sqlite");
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("PRAGMA foreign_keys = ON");
  if (withTables) {
    for (const file of ["0001_account.sql", "0002_share_counts.sql"]) {
      sqlite.exec(readFileSync(join(process.cwd(), "server/account/schema", file), "utf8"));
    }
  }

  const prepare = (sql: string, values: unknown[] = []): Statement => ({
    bind: (...next) => prepare(sql, next),
    first: async <T>() => (sqlite.prepare(sql).get(...values) as T | undefined) ?? null,
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...values) as T[] }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } }),
  });

  return {
    prepare: (sql) => prepare(sql),
    batch: async (statements) => {
      sqlite.exec("BEGIN");
      try {
        const results: unknown[] = [];
        for (const statement of statements) results.push(await statement.run());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
    rows: (sql) => sqlite.prepare(sql).all().map((row: Row) => ({ ...row })),
    exec: (sql) => sqlite.exec(sql),
  };
}

export interface KakaoCall {
  url: string;
  headers: Record<string, string>;
  form: Record<string, string>;
}

type Answer = Response | Error | (() => Response | Error);

/** 쿠키를 기억하는 브라우저 하나와 가짜 카카오. */
export function createWorld(overrides: Partial<AccountEnv> = {}) {
  const db = createTestDb();
  const env: AccountEnv = {
    DB: db,
    APP_ORIGIN: ORIGIN,
    ACCOUNT_SECRET: "test-account-secret",
    NEXT_PUBLIC_ACCOUNT_PROVIDERS: "kakao",
    KAKAO_APP_ID: "1234567",
    KAKAO_REST_API_KEY: "test-rest-key",
    KAKAO_CLIENT_SECRET: "test-client-secret",
    KAKAO_ADMIN_KEY: ADMIN_KEY,
    NEXT_PUBLIC_SHARE_LINKS_FROM: "2026-12-22",
    ...overrides,
  };
  const calls: KakaoCall[] = [];
  const background: Promise<unknown>[] = [];
  const world = {
    db,
    env,
    calls,
    now: START,
    /** 토큰 요청에 돌려줄 id_token 내용을 바꾼다. */
    claims: {} as Record<string, unknown>,
    kakaoId: KAKAO_ID,
    tokenAnswer: null as Answer | null,
    unlinkAnswers: [] as Answer[],
    lastNonce: "",
    browser: () => createBrowser(),
    settle: () => Promise.all(background),
  };

  const deps: Deps = {
    now: () => world.now,
    waitUntil: (promise) => background.push(promise),
    fetch: async (url, init) => {
      const form = Object.fromEntries(new URLSearchParams(String(init?.body ?? "")));
      calls.push({ url, headers: init?.headers as Record<string, string>, form });
      let answer: Answer | null | undefined;
      if (url === "https://kauth.kakao.com/oauth/token") {
        answer = world.tokenAnswer ?? tokenResponse();
      } else if (url === "https://kapi.kakao.com/v1/user/unlink") {
        answer = world.unlinkAnswers.shift() ?? Response.json({ id: Number(form.target_id) });
      }
      if (typeof answer === "function") answer = answer();
      if (!answer) throw new Error(`unexpected fetch ${url}`);
      if (answer instanceof Error) throw answer;
      return answer;
    },
  };

  function tokenResponse(): Response {
    const claims = {
      iss: "https://kauth.kakao.com",
      aud: env.KAKAO_REST_API_KEY,
      sub: world.kakaoId,
      nonce: world.lastNonce,
      iat: Math.floor(world.now / 1000),
      exp: Math.floor(world.now / 1000) + 21600,
      ...world.claims,
    };
    return Response.json({
      token_type: "bearer",
      access_token: "leaky-access-token",
      refresh_token: "leaky-refresh-token",
      id_token: `${encodeJson({ alg: "RS256" })}.${encodeJson(claims)}.signature`,
    });
  }

  function createBrowser() {
    const jar = new Map<string, string>();

    async function send(method: string, path: string, init: { headers?: Record<string, string>; body?: string } = {}) {
      const url = new URL(path, ORIGIN);
      const cookie = [...jar].map(([name, value]) => `${name}=${value}`).join("; ");
      const request = new Request(url, {
        method,
        headers: { ...(cookie ? { Cookie: cookie } : {}), ...init.headers },
        body: init.body,
      });
      const handle = url.pathname.startsWith("/s/") ? openShare : handleAccountRequest;
      const response = await handle(request, env, deps);
      for (const line of response.headers.getSetCookie()) {
        const [pair] = line.split(";");
        const split = pair.indexOf("=");
        if (/Max-Age=0(;|$)/.test(line)) jar.delete(pair.slice(0, split));
        else jar.set(pair.slice(0, split), pair.slice(split + 1));
      }
      return response;
    }

    const browser = {
      jar,
      send,
      get: (path: string) => send("GET", path),
      write: (method: string, path: string, body: unknown, headers: Record<string, string> = {}) =>
        send(method, path, {
          headers: { Origin: ORIGIN, "Content-Type": "application/json", ...headers },
          body: typeof body === "string" ? body : JSON.stringify(body),
        }),
      /** 로그인 버튼을 누르고 카카오에서 돌아올 주소를 만든다. */
      start: async () => {
        const response = await browser.get("/api/auth/kakao/start");
        const url = new URL(response.headers.get("Location") ?? "");
        world.lastNonce = url.searchParams.get("nonce") ?? "";
        return `/api/auth/kakao/callback?code=one-time-code&state=${url.searchParams.get("state")}`;
      },
      login: async () => (await browser.get(await browser.start())).headers.get("Location"),
      join: async () => {
        await browser.login();
        return browser.write("POST", "/api/auth/signup", { age14: true });
      },
      me: async () => (await browser.get("/api/me")).json(),
    };
    return browser;
  }

  return world;
}
