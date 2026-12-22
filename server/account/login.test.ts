import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sha256 } from "./crypto";
import { DAY_MS } from "./sessions";
import { createWorld, KAKAO_ID, ORIGIN } from "./testing";

let logs: string[] = [];
beforeEach(() => {
  logs = [];
  for (const level of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args: unknown[]) => void logs.push(args.join(" ")));
  }
});
afterEach(() => vi.restoreAllMocks());

const counts = (world: ReturnType<typeof createWorld>) =>
  world.db.rows(
    "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM lists) AS lists, (SELECT count(*) FROM sessions) AS sessions"
  )[0];
const EMPTY = { users: 0, lists: 0, sessions: 0 };

describe("로그인 시작", () => {
  it("회원번호만 요청하고 매번 다른 값으로 카카오에 보낸다", async () => {
    const browser = createWorld().browser();
    const response = await browser.get("/api/auth/kakao/start");
    const url = new URL(response.headers.get("Location") ?? "");
    expect(response.status).toBe(302);
    expect(url.origin + url.pathname).toBe("https://kauth.kakao.com/oauth/authorize");
    expect(url.searchParams.get("scope")).toBe("openid");
    expect(url.searchParams.get("client_id")).toBe("test-rest-key");
    expect(url.searchParams.get("redirect_uri")).toBe(`${ORIGIN}/api/auth/kakao/callback`);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.has("prompt")).toBe(false);
    expect(url.toString()).not.toContain("test-client-secret");

    const again = new URL((await browser.get("/api/auth/kakao/start")).headers.get("Location") ?? "");
    for (const name of ["state", "nonce", "code_challenge"]) {
      expect(url.searchParams.get(name)).toMatch(/^[\w-]{43}$/);
      expect(again.searchParams.get(name)).not.toBe(url.searchParams.get(name));
    }
  });

  it("쿠키는 스크립트가 못 읽고 다른 주소가 심을 수 없다", async () => {
    const response = await createWorld().browser().get("/api/auth/kakao/start");
    const [cookie] = response.headers.getSetCookie();
    expect(cookie).toMatch(/^__Host-gl_oauth=/);
    for (const part of ["Path=/", "Secure", "HttpOnly", "SameSite=Lax", "Max-Age=600"]) expect(cookie).toContain(part);
    expect(cookie).not.toContain("Domain");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  it("다른 계정을 고르면 카카오가 다시 묻게 한다", async () => {
    const response = await createWorld().browser().get("/api/auth/kakao/start?switch=1");
    expect(new URL(response.headers.get("Location") ?? "").searchParams.get("prompt")).toBe("login");
  });

  it("넣지 않은 설정이 있으면 시작하지 않고 이름만 기록한다", async () => {
    const world = createWorld({ KAKAO_ADMIN_KEY: "" });
    const response = await world.browser().get("/api/auth/kakao/start");
    expect(response.headers.get("Location")).toBe(`${ORIGIN}/list?login=error`);
    expect(logs).toEqual(["account config_missing KAKAO_ADMIN_KEY"]);
  });
});

describe("카카오에서 돌아옴", () => {
  it("처음 온 사람은 가입을 확인하기 전까지 아무것도 저장하지 않는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    expect(await browser.login()).toBe(`${ORIGIN}/list?login=new`);
    expect(counts(world)).toEqual(EMPTY);
    expect(await browser.me()).toEqual({ user: null });
    expect(browser.jar.has("__Host-gl_oauth")).toBe(false);

    const [call] = world.calls;
    expect(call.form).toMatchObject({
      grant_type: "authorization_code",
      client_id: "test-rest-key",
      client_secret: "test-client-secret",
      redirect_uri: `${ORIGIN}/api/auth/kakao/callback`,
      code: "one-time-code",
    });
  });

  it("시작할 때 보낸 확인값과 짝이 맞는 값을 토큰 요청에 넣는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    const start = await browser.get("/api/auth/kakao/start");
    const url = new URL(start.headers.get("Location") ?? "");
    await browser.get(`/api/auth/kakao/callback?code=c&state=${url.searchParams.get("state")}`);
    expect(await sha256(world.calls[0].form.code_verifier)).toBe(url.searchParams.get("code_challenge"));
  });

  it("가입한 사람은 바로 로그인된다", async () => {
    const world = createWorld();
    await world.browser().join();
    const phone = world.browser();
    expect(await phone.login()).toBe(`${ORIGIN}/list?login=ok`);
    expect(counts(world)).toEqual({ users: 1, lists: 1, sessions: 2 });
    expect((await phone.me()).user.provider).toBe("kakao");
  });

  it("같은 브라우저에서 다시 로그인하면 예전 로그인 상태를 남기지 않는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    const before = browser.jar.get("__Host-gl_session");
    await browser.login();
    expect(browser.jar.get("__Host-gl_session")).not.toBe(before);
    expect(counts(world).sessions).toBe(1);
  });

  it("쿠키가 없거나 state 가 다르거나 10분이 지나면 카카오에 묻지도 않는다", async () => {
    const world = createWorld();
    const none = await world.browser().get("/api/auth/kakao/callback?code=c&state=s");
    expect(none.headers.get("Location")).toBe(`${ORIGIN}/list?login=expired`);

    const browser = world.browser();
    await browser.start();
    const wrong = await browser.get("/api/auth/kakao/callback?code=c&state=wrong");
    expect(wrong.headers.get("Location")).toBe(`${ORIGIN}/list?login=expired`);
    expect(browser.jar.size).toBe(0);

    const late = await browser.start();
    world.now += 10 * 60 * 1000;
    expect((await browser.get(late)).headers.get("Location")).toBe(`${ORIGIN}/list?login=expired`);
    expect(world.calls).toEqual([]);
  });

  it("돌아오는 주소를 두 번 열어도 두 번째는 쓰지 않는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    const callback = await browser.start();
    await browser.get(callback);
    expect((await browser.get(callback)).headers.get("Location")).toBe(`${ORIGIN}/list?login=expired`);
    expect(world.calls).toHaveLength(1);
  });

  it("취소와 다른 오류를 나눈다", async () => {
    const world = createWorld();
    const browser = world.browser();
    const cancel = (await browser.start()).replace("code=one-time-code", "error=access_denied");
    expect((await browser.get(cancel)).headers.get("Location")).toBe(`${ORIGIN}/list?login=cancel`);
    const other = (await browser.start()).replace("code=one-time-code", "error=server_error");
    expect((await browser.get(other)).headers.get("Location")).toBe(`${ORIGIN}/list?login=error`);
    expect(world.calls).toEqual([]);
  });

  it("토큰을 못 받으면 다시 시도하지 않고 카카오 오류 번호만 기록한다", async () => {
    const world = createWorld();
    const browser = world.browser();
    world.tokenAnswer = () =>
      Response.json({ error: "invalid_client", error_code: "KOE010", error_description: "secret detail" }, { status: 401 });
    expect(await browser.login()).toBe(`${ORIGIN}/list?login=error`);
    expect(logs).toEqual(["account login_failed kakao token_401 KOE010"]);
    world.tokenAnswer = new Error("timeout");
    expect(await browser.login()).toBe(`${ORIGIN}/list?login=error`);
    expect(world.calls).toHaveLength(2);
    expect(counts(world)).toEqual(EMPTY);
  });

  it.each([
    ["iss", { iss: "https://evil.example" }],
    ["aud", { aud: "other-app" }],
    ["exp", { exp: 1 }],
    ["exp", { exp: undefined }],
    ["nonce", { nonce: "other" }],
    ["sub", { sub: "" }],
    ["sub", { sub: 4000000001 }],
    ["sub", { sub: "9".repeat(256) }],
  ])("id_token 의 %s 이 틀리면 로그인되지 않는다", async (name, claims) => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    const before = counts(world);
    world.claims = claims;
    const other = world.browser();
    expect(await other.login()).toBe(`${ORIGIN}/list?login=error`);
    expect(other.jar.size).toBe(0);
    expect(counts(world)).toEqual(before);
    expect(logs).toEqual([`account login_failed kakao id_token_${name}`]);
  });

  it("id_token 이 없거나 깨져 있어도 오류로 돌려보낸다", async () => {
    const world = createWorld();
    for (const body of ["", "[]", "{}", '{"id_token":"a.b.c"}', '{"id_token":"a"}']) {
      world.tokenAnswer = () => new Response(body);
      expect(await world.browser().login()).toBe(`${ORIGIN}/list?login=error`);
    }
  });
});

describe("가입 확인", () => {
  it("만 14세 이상이라고 체크해야만 가입된다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.login();
    for (const body of [{}, { age14: false }, { age14: "true" }, { age14: 1 }]) {
      const response = await browser.write("POST", "/api/auth/signup", body);
      expect(response.status).toBe(400);
    }
    expect(counts(world)).toEqual(EMPTY);

    const done = await browser.write("POST", "/api/auth/signup", { age14: true });
    expect(await done.json()).toEqual({ ok: true });
    expect(counts(world)).toEqual({ users: 1, lists: 1, sessions: 1 });
    expect(browser.jar.has("__Host-gl_signup")).toBe(false);
    expect((await browser.me()).list).toEqual({ name: "", keys: [], version: 0 });
  });

  it("나이, 이름, 이메일을 둘 칸이 없다", () => {
    const columns = createWorld().db.rows("SELECT name FROM pragma_table_info('users')").map((row) => row.name);
    expect(columns).toEqual(["id", "provider", "provider_user_id", "created_at", "last_seen_at"]);
  });

  it("두 번 눌러도 회원은 하나만 생긴다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.login();
    const cookie = browser.jar.get("__Host-gl_signup") ?? "";
    await browser.write("POST", "/api/auth/signup", { age14: true });
    browser.jar.set("__Host-gl_signup", cookie);
    expect((await browser.write("POST", "/api/auth/signup", { age14: true })).status).toBe(200);
    expect(counts(world)).toEqual({ users: 1, lists: 1, sessions: 1 });
  });

  it("서명이 틀리거나 10분이 지난 쿠키로는 가입할 수 없다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.login();
    const [payload, signature] = (browser.jar.get("__Host-gl_signup") ?? "").split(".");
    const forged = btoa(JSON.stringify({ provider: "kakao", sub: "1", expires: world.now + 1000 })).replace(/=+$/, "");
    for (const cookie of [`${forged}.${signature}`, `${payload}.x`, payload, "", "a.b.c"]) {
      browser.jar.set("__Host-gl_signup", cookie);
      const response = await browser.write("POST", "/api/auth/signup", { age14: true });
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: "signup_expired" });
    }
    browser.jar.set("__Host-gl_signup", `${payload}.${signature}`);
    world.now += 10 * 60 * 1000;
    expect((await browser.write("POST", "/api/auth/signup", { age14: true })).status).toBe(401);
    expect(counts(world)).toEqual(EMPTY);
  });

  it("안 하겠다고 하면 카카오 연결을 끊고 가입 쿠키를 지운다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.login();
    world.unlinkAnswers = [new Error("down"), new Error("down")];
    expect((await browser.write("POST", "/api/auth/signup/cancel", {})).status).toBe(200);
    expect(world.calls.at(-1)?.form).toEqual({ target_id_type: "user_id", target_id: KAKAO_ID });
    expect(browser.jar.size).toBe(0);
    expect(counts(world)).toEqual(EMPTY);
  });

  it("다른 탭에서 이미 가입했다면 취소를 눌러도 연결을 끊지 않는다", async () => {
    const world = createWorld();
    const tab = world.browser();
    await tab.login();
    await world.browser().join();
    const before = world.calls.length;
    expect((await tab.write("POST", "/api/auth/signup/cancel", {})).status).toBe(200);
    expect(world.calls).toHaveLength(before);
    expect(counts(world).users).toBe(1);
  });
});

describe("로그인 상태", () => {
  it("데이터베이스에는 해시만 남는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    const token = browser.jar.get("__Host-gl_session") ?? "";
    expect(token).toMatch(/^[\w-]{43}$/);
    expect(world.db.rows("SELECT token_hash FROM sessions")).toEqual([{ token_hash: await sha256(token) }]);
    const everything = JSON.stringify(["users", "lists", "sessions"].map((t) => world.db.rows(`SELECT * FROM ${t}`)));
    for (const secret of [token, "leaky-", "one-time-code"]) expect(everything).not.toContain(secret);
  });

  it("90일 동안 안 쓰면 끝나고 쿠키를 치운다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    world.now += 90 * DAY_MS;
    expect(await browser.me()).toEqual({ user: null });
    expect(browser.jar.size).toBe(0);
  });

  it("60일보다 적게 남았을 때 쓰면 다시 90일이 된다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    world.now += 29 * DAY_MS;
    expect((await browser.get("/api/me")).headers.getSetCookie()).toEqual([]);
    world.now += 2 * DAY_MS;
    const renewed = await browser.get("/api/me");
    expect(renewed.headers.getSetCookie()[0]).toContain(`Max-Age=${90 * 24 * 60 * 60}`);
    expect(world.db.rows("SELECT expires_at FROM sessions")).toEqual([{ expires_at: world.now + 90 * DAY_MS }]);
    world.now += 89 * DAY_MS;
    expect((await browser.me()).user).not.toBeNull();
  });

  it("마지막 이용 시각은 하루에 한 번만 고친다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    const joined = world.now;
    world.now += DAY_MS - 1;
    await browser.me();
    expect(world.db.rows("SELECT last_seen_at FROM users")).toEqual([{ last_seen_at: joined }]);
    world.now += 1;
    await browser.me();
    expect(world.db.rows("SELECT last_seen_at FROM users")).toEqual([{ last_seen_at: world.now }]);
  });

  it("쓰기가 막힌 날에도 내 리스트는 읽힌다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    world.now += 40 * DAY_MS;
    world.db.batch = async () => {
      throw new Error("D1_ERROR: daily limit");
    };
    const response = await browser.get("/api/me");
    expect((await response.json()).list.version).toBe(0);
    expect(response.headers.getSetCookie()).toEqual([]);
  });

  it("로그아웃은 그 기기만 한다", async () => {
    const world = createWorld();
    const pc = world.browser();
    const phone = world.browser();
    await pc.join();
    await phone.login();
    expect((await pc.write("POST", "/api/auth/logout", {})).status).toBe(200);
    expect(pc.jar.size).toBe(0);
    expect(await pc.me()).toEqual({ user: null });
    expect((await phone.me()).user).not.toBeNull();
  });
});

it("기록에는 회원번호도 쿠키도 토큰도 남지 않는다", async () => {
  const world = createWorld();
  const browser = world.browser();
  await browser.join();
  world.unlinkAnswers = [Response.json({ msg: `user ${KAKAO_ID}`, code: -401 }, { status: 401 })];
  await browser.write("POST", "/api/account/delete", { confirm: "delete" });
  world.claims = { aud: "x" };
  await browser.login();
  world.db.exec("DROP TABLE lists");
  await browser.get("/api/me");
  const text = logs.join("\n");
  expect(logs).toHaveLength(3);
  expect(text).toContain("db_no_table");
  for (const secret of [KAKAO_ID, "leaky-", "one-time-code", "test-", ...browser.jar.values()]) {
    expect(text).not.toContain(secret);
  }
});
