import { beforeEach, describe, expect, it, vi } from "vitest";
import { MY_LIST_MAX } from "../../src/lib/mylist";
import { WRITES_PER_DAY } from "./lists";
import { DAY_MS } from "./sessions";
import { ADMIN_KEY, createWorld, KAKAO_ID, ORIGIN } from "./testing";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

type World = ReturnType<typeof createWorld>;
const count = (world: World, table: string) => world.db.rows(`SELECT * FROM ${table}`).length;
const list = (keys: string[], version = 0, name = "") => ({ name, keys, version });

async function joined(overrides = {}) {
  const world = createWorld(overrides);
  const browser = world.browser();
  await browser.join();
  return { world, browser };
}

describe("리스트 저장", () => {
  it("저장하면 다른 기기에서도 같은 순서로 보인다", async () => {
    const { world, browser } = await joined();
    const keys = ["shanghai/the-bund", "dalian/xi-ding"];
    const saved = await browser.write("PUT", "/api/list", list(keys, 0, "  대련   3박 4일 "));
    expect(await saved.json()).toEqual({ version: 1 });
    const phone = world.browser();
    await phone.login();
    expect((await phone.me()).list).toEqual({ name: "대련 3박 4일", keys, version: 1 });
  });

  it("그 사이 다른 기기가 저장했으면 409 와 지금 리스트를 준다", async () => {
    const { world, browser } = await joined();
    const phone = world.browser();
    await phone.login();
    await phone.write("PUT", "/api/list", list(["dalian/xi-ding"]));
    const response = await browser.write("PUT", "/api/list", list(["shanghai/the-bund"]));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: "conflict", list: list(["dalian/xi-ding"], 1) });
  });

  it("하루 300번까지만 저장되고 다음 날(UTC) 다시 된다", async () => {
    const { world, browser } = await joined();
    for (let version = 0; version < WRITES_PER_DAY; version += 1) {
      expect((await browser.write("PUT", "/api/list", list([], version))).status).toBe(200);
    }
    const blocked = await browser.write("PUT", "/api/list", list([], WRITES_PER_DAY));
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: "too_many_writes" });
    world.now += DAY_MS;
    expect((await browser.write("PUT", "/api/list", list([], WRITES_PER_DAY))).status).toBe(200);
  });

  it("틀린 값은 조용히 고치지 않고 거절한다", async () => {
    const { browser } = await joined();
    const many = Array.from({ length: MY_LIST_MAX + 1 }, (_, i) => `dalian/place-${i}`);
    const bad: unknown[] = [
      list(["Dalian/Xi Ding"]),
      list(["dalian/a", "dalian/a"]),
      list(many),
      { name: "", keys: "dalian/a", version: 0 },
      { name: "", keys: [{ a: 1 }], version: 0 },
      { name: 3, keys: [], version: 0 },
      { name: "", keys: [], version: "0" },
      { name: "", keys: [], version: 0.5 },
      { name: "", keys: [] },
      [],
      "not json",
    ];
    for (const body of bad) expect((await browser.write("PUT", "/api/list", body)).status).toBe(400);
    expect((await browser.write("PUT", "/api/list", list(many.slice(1)))).status).toBe(200);
  });

  it("합친 장소의 옛 키는 받아서 남긴 장소의 키로 저장하고, 옛 키로 저장된 목록도 새 키로 읽는다", async () => {
    const { world, browser } = await joined();
    const saved = await browser.write("PUT", "/api/list", list(["shanghai/shanghai-yangs-dumpling", "dalian/xi-ding"]));
    expect(saved.status).toBe(200);
    expect((await browser.me()).list.keys).toEqual(["shanghai/xiaoyang-shengjian", "dalian/xi-ding"]);
    // 합치기 전에 저장된 행(옛 키 그대로)
    world.db.exec(`UPDATE lists SET place_keys = '${JSON.stringify(["beijing/hema-xiansheng", "beijing/hema-fresh"])}'`);
    expect((await browser.me()).list.keys).toEqual(["beijing/hema-fresh"]);
  });

  it("너무 큰 본문은 413", async () => {
    const { browser } = await joined();
    const response = await browser.write("PUT", "/api/list", list([], 0, "가".repeat(7000)));
    expect(response.status).toBe(413);
    const longKeys = Array.from({ length: 99 }, (_, i) => `dalian/${"a".repeat(195)}${i + 10}`);
    expect((await browser.write("PUT", "/api/list", list(longKeys))).status).toBe(413);
  });

  it("로그인하지 않으면 401 이고, 남의 회원 id 를 넣어도 내 리스트만 바뀐다", async () => {
    const { world, browser } = await joined();
    expect((await world.browser().write("PUT", "/api/list", list([]))).status).toBe(401);

    world.kakaoId = "4000000002";
    const other = world.browser();
    await other.join();
    const otherId = (await other.me()).user.id;
    await browser.write("PUT", "/api/list", { ...list(["dalian/xi-ding"]), user_id: otherId, id: otherId });
    expect((await other.me()).list.keys).toEqual([]);
    expect((await browser.me()).list.keys).toEqual(["dalian/xi-ding"]);
  });
});

describe("다른 사이트에서 온 요청", () => {
  const writes: [string, string, unknown][] = [
    ["POST", "/api/auth/signup", { age14: true }],
    ["POST", "/api/auth/signup/cancel", {}],
    ["POST", "/api/auth/logout", {}],
    ["PUT", "/api/list", list(["dalian/xi-ding"])],
    ["POST", "/api/account/delete", { confirm: "delete" }],
  ];

  it.each(writes)("%s %s 은 출처가 글자까지 같을 때만 받는다", async (method, path, body) => {
    const { world, browser } = await joined();
    for (const origin of ["https://evil.example", `https://main.list.example`, "null", `${ORIGIN}/`]) {
      const response = await browser.write(method, path, body, { Origin: origin });
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: "bad_origin" });
    }
    const noOrigin = await browser.send(method, path, {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(noOrigin.status).toBe(403);
    const form = await browser.write(method, path, body, { "Content-Type": "text/plain" });
    expect(form.status).toBe(400);
    expect((await browser.me()).list.version).toBe(0);
    expect(count(world, "users")).toBe(1);
  });
});

describe("탈퇴", () => {
  it("카카오 연결을 끊고 세 표를 모두 비운다", async () => {
    const { world, browser } = await joined();
    await world.browser().login();
    const response = await browser.write("POST", "/api/account/delete", { confirm: "delete" });
    expect(await response.json()).toEqual({ ok: true });
    const call = world.calls.at(-1);
    expect(call?.headers.Authorization).toBe(`KakaoAK ${ADMIN_KEY}`);
    expect(call?.form).toEqual({ target_id_type: "user_id", target_id: KAKAO_ID });
    for (const table of ["users", "lists", "sessions"]) expect(count(world, table)).toBe(0);
    expect(browser.jar.size).toBe(0);
  });

  it("확인 값이 없으면 지우지 않는다", async () => {
    const { world, browser } = await joined();
    expect((await browser.write("POST", "/api/account/delete", {})).status).toBe(400);
    expect(count(world, "users")).toBe(1);
  });

  it("이미 끊긴 연결은 성공으로 보고, 카카오 쪽 오류는 한 번만 더 해 본다", async () => {
    const first = await joined();
    first.world.unlinkAnswers = [Response.json({ msg: "NotRegisteredUserException", code: -101 }, { status: 400 })];
    expect((await first.browser.write("POST", "/api/account/delete", { confirm: "delete" })).status).toBe(200);

    for (const answer of [
      new Error("timeout"),
      Response.json({ code: -603 }, { status: 400 }),
      Response.json({ code: -1 }, { status: 400 }),
      new Response("bad gateway", { status: 502 }),
    ]) {
      const { world, browser } = await joined();
      world.unlinkAnswers = [answer];
      expect((await browser.write("POST", "/api/account/delete", { confirm: "delete" })).status).toBe(200);
      expect(count(world, "users")).toBe(0);
    }
  });

  it("연결을 못 끊으면 아무것도 지우지 않고 502", async () => {
    const { world, browser } = await joined();
    const before = world.calls.length;
    world.unlinkAnswers = [new Error("down"), new Error("down"), new Error("down")];
    const response = await browser.write("POST", "/api/account/delete", { confirm: "delete" });
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "provider_failed" });
    expect(world.calls.length - before).toBe(2);
    expect((await browser.me()).user).not.toBeNull();

    world.unlinkAnswers = [Response.json({ code: -401 }, { status: 401 })];
    expect((await browser.write("POST", "/api/account/delete", { confirm: "delete" })).status).toBe(502);
    expect(world.calls.length - before).toBe(3);
  });
});

describe("카카오가 보내는 연결 해제 알림", () => {
  const notify = (world: World, form: Record<string, string>, key = `KakaoAK ${ADMIN_KEY}`) =>
    world.browser().send("POST", "/api/webhooks/kakao/unlink", {
      headers: { Authorization: key, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(form).toString(),
    });
  const valid = { app_id: "1234567", user_id: KAKAO_ID, referrer_type: "UNLINK_FROM_APPS" };

  it("그 회원의 정보를 모두 지운다", async () => {
    const { world, browser } = await joined();
    expect((await notify(world, valid)).status).toBe(200);
    for (const table of ["users", "lists", "sessions"]) expect(count(world, table)).toBe(0);
    expect(await browser.me()).toEqual({ user: null });
    expect((await notify(world, valid)).status).toBe(200);
  });

  it("키가 틀리면 401 이고 지우지 않는다", async () => {
    const { world } = await joined();
    for (const key of ["", ADMIN_KEY, "KakaoAK ", "KakaoAK undefined", `KakaoAK ${ADMIN_KEY}x`]) {
      expect((await notify(world, valid, key)).status).toBe(401);
    }
    expect(count(world, "users")).toBe(1);
  });

  it("관리자 키를 넣지 않았으면 아무 키도 통하지 않는다", async () => {
    const world = createWorld({ KAKAO_ADMIN_KEY: undefined });
    for (const key of ["KakaoAK ", "KakaoAK undefined"]) expect((await notify(world, valid, key)).status).toBe(401);
  });

  it("다른 앱이거나 회원번호가 없으면 지우지 않고 200", async () => {
    const { world } = await joined();
    const forms: Record<string, string>[] = [
      { ...valid, app_id: "999" },
      { app_id: "1234567" },
      { ...valid, user_id: "" },
      { ...valid, user_id: "1 OR 1=1" },
    ];
    for (const form of forms) expect((await notify(world, form)).status).toBe(200);
    expect(count(world, "users")).toBe(1);
  });

  it("데이터베이스가 실패해도 200 으로 답한다", async () => {
    const world = createWorld();
    world.db.exec("DROP TABLE users");
    expect((await notify(world, valid)).status).toBe(200);
  });
});

describe("오래된 것 정리", () => {
  it("로그인할 때 끝난 로그인 상태와 2년 안 쓴 회원을 5명까지 지운다", async () => {
    const world = createWorld();
    for (let i = 0; i < 7; i += 1) {
      world.kakaoId = `500000000${i}`;
      await world.browser().join();
    }
    world.now += 700 * DAY_MS;
    world.kakaoId = KAKAO_ID;
    await world.browser().join();
    world.now += 31 * DAY_MS;
    world.unlinkAnswers = [Response.json({ code: -401 }, { status: 401 })];
    await world.browser().login();
    await world.settle();
    expect(count(world, "users")).toBe(4);
    expect(count(world, "sessions")).toBe(2);
    expect(world.db.rows(`SELECT id FROM users WHERE provider_user_id = '${KAKAO_ID}'`)).toHaveLength(1);
  });

  it("오래 안 쓴 사람이 직접 돌아오면 지우지 않는다", async () => {
    const { world } = await joined();
    world.now += 900 * DAY_MS;
    expect(await world.browser().login()).toBe(`${ORIGIN}/list?login=ok`);
    await world.settle();
    expect(count(world, "users")).toBe(1);
  });
});

describe("켜고 끄기", () => {
  it.each([undefined, "", "google", "paused", "kakao,paused"])("값이 %s 이면 로그인과 가입을 시작할 수 없다", async (value) => {
    const { world, browser } = await joined();
    await browser.write("PUT", "/api/list", list(["dalian/xi-ding"]));
    const newcomer = world.browser();
    world.kakaoId = "4000000002";
    await newcomer.login();
    const callback = await world.browser().start();
    world.env.NEXT_PUBLIC_ACCOUNT_PROVIDERS = value;

    expect((await browser.get("/api/auth/kakao/start")).status).toBe(404);
    expect((await browser.get(callback)).headers.get("Location")).toBe(`${ORIGIN}/list?login=error`);
    expect((await newcomer.write("POST", "/api/auth/signup", { age14: true })).status).toBe(404);
    expect(count(world, "users")).toBe(1);

    expect((await browser.write("PUT", "/api/list", list([], 1))).status).toBe(200);
    expect((await browser.write("POST", "/api/account/delete", { confirm: "delete" })).status).toBe(200);
    expect(count(world, "users")).toBe(0);
  });

  it("구글 주소와 모르는 주소는 404", async () => {
    const browser = createWorld({ NEXT_PUBLIC_ACCOUNT_PROVIDERS: "kakao,google" }).browser();
    for (const path of ["/api/auth/google/start", "/api/auth/google/callback", "/api", "/api/list", "/api/me/", "/api/x"]) {
      const response = await browser.get(path);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
    }
    expect((await browser.write("POST", "/api/me", {})).status).toBe(404);
    expect((await browser.write("POST", "/api/auth/kakao/start", {})).status).toBe(404);
  });

  it.each([
    { DB: undefined },
    { APP_ORIGIN: undefined },
    { APP_ORIGIN: `${ORIGIN}/` },
    { APP_ORIGIN: "http://list.example" },
    { APP_ORIGIN: "list.example" },
  ])("DB 나 주소 설정이 없으면(%o) 모두 404", async (overrides) => {
    const browser = createWorld(overrides).browser();
    for (const path of ["/api/me", "/api/auth/kakao/start"]) expect((await browser.get(path)).status).toBe(404);
    const webhook = await browser.send("POST", "/api/webhooks/kakao/unlink", {
      headers: { Authorization: `KakaoAK ${ADMIN_KEY}` },
      body: "",
    });
    expect(webhook.status).toBe(404);
  });

  it("배포마다 생기는 다른 주소에서는 데이터를 만질 수 없고 로그인은 원래 주소로 보낸다", async () => {
    const { world, browser } = await joined();
    const other = "https://abc123.list.example";
    expect((await browser.get(`${other}/api/me`)).status).toBe(404);
    const save = await browser.write("PUT", `${other}/api/list`, list([]), { Origin: other });
    expect(save.status).toBe(404);
    expect((await browser.get(`${other}/api/auth/kakao/callback?code=c&state=s`)).status).toBe(404);
    const start = await browser.get(`${other}/api/auth/kakao/start`);
    expect(start.headers.get("Location")).toBe(`${ORIGIN}/list`);
    expect(start.headers.getSetCookie()).toEqual([]);
    expect(count(world, "users")).toBe(1);
  });

  it("표를 만들지 않았으면 500 이고 로그인은 안내 화면으로 돌아간다", async () => {
    const { world, browser } = await joined();
    world.db.exec("DROP TABLE lists; DROP TABLE sessions; DROP TABLE users");
    expect((await browser.get("/api/me")).status).toBe(500);
    expect(await browser.login()).toBe(`${ORIGIN}/list?login=error`);
  });
});
