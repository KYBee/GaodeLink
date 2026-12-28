import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildShareUrl } from "../../src/lib/mylist";
import type { Deps } from "../account/config";
import type { Db } from "../account/db";
import { DAY_MS } from "../account/sessions";
import { createWorld, ORIGIN, START } from "../account/testing";
import {
  openShare,
  SHARE_BODY_MAX_BYTES,
  SHARE_ID_PATTERN,
  SHARE_ID_TRIES,
  SHARE_KEEP_MS,
  SHARE_TOUCH_AFTER_MS,
  shareIdOf,
  SHARES_CLEAN_EVERY,
  SHARES_CLEAN_LIMIT,
  SHARES_COUNT_EVERY,
  SHARES_MAX_ROWS,
  SHARES_PER_DAY,
} from "./shares";

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  log = vi.spyOn(console, "log").mockImplementation(() => {});
});

// START 는 2026-12-22 12시(한국), UTC 로는 03시.
const OPEN = { NEXT_PUBLIC_SHORT_LINKS_FROM: "2026-12-22" };
const KEYS = ["shanghai/shanghai-the-bund", "beijing/798-art-district"];
const LIST = { name: "상하이 & 베이징", keys: KEYS };
type World = ReturnType<typeof createWorld>;

const create = (world: World, body: unknown = LIST, headers: Record<string, string> = {}) =>
  world.browser().write("POST", "/api/public/share", body, headers);
const idOf = async (response: Response) => ((await response.json()) as { id: string }).id;
const shares = (world: World) => world.db.rows("SELECT * FROM shares ORDER BY created_at, id");

/** 열기는 functions/s/[id].ts 와 같은 함수를 부른다. 뒤에서 하는 일은 pending 에 모인다. */
function opener(world: World) {
  const pending: Promise<unknown>[] = [];
  const deps: Deps = {
    now: () => world.now,
    waitUntil: (promise) => pending.push(promise),
    fetch: () => Promise.reject(new Error("no fetch")),
  };
  return {
    open: (path: string, init: RequestInit = {}) => openShare(new Request(new URL(path, ORIGIN), init), world.env, deps),
    settle: () => Promise.all(pending),
  };
}

/** 표에 줄을 한꺼번에 넣는다. */
function seed(world: World, count: number, createdAt: number, openedAt = createdAt, prefix = "seed") {
  world.db.exec(
    `INSERT INTO shares (id, name, place_keys, created_at, last_opened_at)
     WITH RECURSIVE n(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM n WHERE x < ${count})
     SELECT '${prefix}' || x, '', '["beijing/798-art-district"]', ${createdAt}, ${openedAt} FROM n`
  );
}

const unescape = (text: string) =>
  text.replace(/&#(\d+);/g, (_, code: string) => String.fromCharCode(Number(code)));
const ogOf = (html: string, property: string) =>
  unescape(new RegExp(`<meta property="${property}" content="([^"]*)">`).exec(html)?.[1] ?? "");
const targetOf = (html: string) => unescape(/id="open" href="([^"]+)"/.exec(html)?.[1] ?? "");

describe("POST /api/public/share", () => {
  it("이름과 장소로 10자 ID를 만들고, 같은 리스트는 같은 ID에 한 줄만 쓴다", async () => {
    const world = createWorld(OPEN);
    const response = await create(world);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("Set-Cookie")).toBeNull();
    const id = await idOf(response);
    expect(id).toMatch(SHARE_ID_PATTERN);
    expect(id).toBe(await shareIdOf(LIST.name, KEYS));
    expect(shares(world)).toEqual([
      { id, name: LIST.name, place_keys: JSON.stringify(KEYS), created_at: START, last_opened_at: START },
    ]);

    world.now += DAY_MS;
    expect(await idOf(await create(world))).toBe(id);
    expect(shares(world)).toHaveLength(1);
    // 이름이나 순서가 다르면 다른 리스트다.
    expect(await idOf(await create(world, { ...LIST, name: "" }))).not.toBe(id);
    expect(await idOf(await create(world, { ...LIST, keys: [...KEYS].reverse() }))).not.toBe(id);
    expect(shares(world)).toHaveLength(3);
  });

  it("ID가 다른 리스트와 겹치면 소금을 바꿔 다시 만들고, 다음에도 같은 ID를 준다", async () => {
    const world = createWorld(OPEN);
    const taken = await shareIdOf(LIST.name, KEYS);
    world.db.exec(`INSERT INTO shares VALUES ('${taken}', '다른 리스트', '["beijing/hema-fresh"]', ${START}, ${START})`);
    const id = await idOf(await create(world));
    expect(id).toBe(await shareIdOf(LIST.name, KEYS, 1));
    expect(id).not.toBe(taken);
    expect(await idOf(await create(world))).toBe(id);
    expect(shares(world).map((row) => row.name).sort()).toEqual([LIST.name, "다른 리스트"].sort());
  });

  it("다시 만들어도 계속 겹치면 503", async () => {
    const world = createWorld(OPEN);
    for (let salt = 0; salt < SHARE_ID_TRIES; salt += 1) {
      const id = await shareIdOf(LIST.name, KEYS, salt);
      world.db.exec(`INSERT INTO shares VALUES ('${id}', '다른 리스트 ${salt}', '["beijing/hema-fresh"]', ${START}, ${START})`);
    }
    expect((await create(world)).status).toBe(503);
    expect(log).toHaveBeenCalledWith("public share_failed id_taken");
  });

  it("옛 키는 남긴 키로 바꾸고, 중복과 공개 장소에 없는 키는 버린다", async () => {
    const world = createWorld(OPEN);
    const keys = [
      "shanghai/shanghai-yangs-dumpling",
      "shanghai/xiaoyang-shengjian",
      "nowhere/no-such-place",
      "beijing/798-art-district",
      "beijing/798-art-district",
    ];
    const id = await idOf(await create(world, { name: "합친 곳", keys }));
    expect(shares(world)[0].place_keys).toBe(JSON.stringify(["shanghai/xiaoyang-shengjian", "beijing/798-art-district"]));
    const same = await create(world, { name: "합친 곳", keys: ["shanghai/xiaoyang-shengjian", "beijing/798-art-district"] });
    expect(await idOf(same)).toBe(id);
    expect(shares(world)).toHaveLength(1);
  });

  it("이름은 내 리스트 이름처럼 한 줄 30자로 다듬는다", async () => {
    const world = createWorld(OPEN);
    await create(world, { name: "가".repeat(40), keys: KEYS });
    await create(world, { name: "  상하이\n\t먹방‮  ", keys: KEYS });
    await create(world, { name: "   ", keys: KEYS });
    expect(shares(world).map((row) => row.name).sort()).toEqual(["", "가".repeat(30), "상하이 먹방"].sort());
  });

  it("틀린 본문, 없는 장소뿐인 리스트, 다른 사이트, 20KB 넘는 본문은 받지 않는다", async () => {
    const world = createWorld(OPEN);
    for (const body of [
      "not json",
      "[]",
      {},
      { name: "a" },
      { name: 1, keys: KEYS },
      { name: "a", keys: "beijing/798-art-district" },
      { name: "a", keys: [] },
      { name: "a", keys: ["<b>"] },
      { name: "a", keys: [...KEYS, 1] },
      { name: "a", keys: ["nowhere/no-such-place"] },
      { name: "a", keys: Array.from({ length: 101 }, () => KEYS[0]) },
    ]) {
      expect((await create(world, body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await create(world, LIST, { Origin: "https://evil.example" })).status).toBe(403);
    expect((await create(world, LIST, { "Content-Type": "text/plain" })).status).toBe(400);
    expect((await create(world, { ...LIST, pad: "x".repeat(SHARE_BODY_MAX_BYTES) })).status).toBe(413);
    expect((await world.browser().get("/api/public/share")).status).toBe(404);
    expect(shares(world)).toHaveLength(0);
  });

  it("켜는 날 전이거나 날짜가 없거나 틀리면 404 이고 만들지 않는다. 열기는 그래도 된다", async () => {
    for (const from of [undefined, "", "2026-12-23", "2026-02-30", "곧"]) {
      const world = createWorld({ NEXT_PUBLIC_SHORT_LINKS_FROM: from });
      const response = await create(world);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
      expect(shares(world)).toHaveLength(0);
    }
    // 한국 0시(UTC 전날 15시)부터 켜진다.
    const world = createWorld({ NEXT_PUBLIC_SHORT_LINKS_FROM: "2026-12-23" });
    world.now = Date.UTC(2026, 11, 22, 14, 59, 59);
    expect((await create(world)).status).toBe(404);
    world.now = Date.UTC(2026, 11, 22, 15, 0, 0);
    const id = await idOf(await create(world));

    world.env.NEXT_PUBLIC_SHORT_LINKS_FROM = "";
    expect((await create(world)).status).toBe(404);
    expect((await opener(world).open(`/s/${id}`)).status).toBe(200);
  });

  it("로그인 스위치가 꺼져 있어도 만들고, 쿠키를 읽지도 심지도 않는다", async () => {
    const world = createWorld(OPEN);
    const browser = world.browser();
    await browser.join();
    world.env.NEXT_PUBLIC_ACCOUNT_PROVIDERS = "";
    const response = await browser.write("POST", "/api/public/share", LIST);
    expect(response.status).toBe(200);
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(Object.keys(shares(world)[0]).sort()).toEqual(["created_at", "id", "last_opened_at", "name", "place_keys"]);
  });

  it("하루(UTC) 새 링크 500개를 넘으면 429, 이미 있는 리스트는 그대로 주고 다음 UTC 날 다시 된다", async () => {
    const world = createWorld(OPEN);
    const known = await idOf(await create(world));
    // 어제 만들어 오늘 연 링크는 오늘 만든 수에 넣지 않는다.
    seed(world, 600, START - 2 * DAY_MS, START, "opened");
    seed(world, SHARES_PER_DAY - 2, START);
    expect((await create(world, { ...LIST, name: "500번째" })).status).toBe(200);
    const blocked = await create(world, { ...LIST, name: "501번째" });
    expect(blocked.status).toBe(429);
    expect(await blocked.json()).toEqual({ error: "too_many" });
    expect(await idOf(await create(world))).toBe(known);

    world.now = Date.UTC(2026, 11, 23, 0, 0, 0);
    expect((await create(world, { ...LIST, name: "501번째" })).status).toBe(200);
  });

  it("표가 5만 줄에 차면 429 이고, 5만 줄을 넘지 않는다", async () => {
    const old = START - 10 * DAY_MS;
    const full = createWorld(OPEN);
    seed(full, SHARES_MAX_ROWS, old);
    expect((await create(full)).status).toBe(429);

    const world = createWorld(OPEN);
    seed(world, SHARES_MAX_ROWS - SHARES_COUNT_EVERY, old);
    for (let i = 0; i < SHARES_COUNT_EVERY; i += 1) {
      expect((await create(world, { ...LIST, name: `리스트 ${i}` })).status).toBe(200);
    }
    expect(shares(world)).toHaveLength(SHARES_MAX_ROWS);
    expect((await create(world, { ...LIST, name: "넘침" })).status).toBe(429);
    expect(shares(world)).toHaveLength(SHARES_MAX_ROWS);
    // 이미 있는 리스트는 찬 표에서도 준다.
    expect((await create(world, { ...LIST, name: "리스트 0" })).status).toBe(200);

    // 찼다고 본 뒤 10분은 다시 세지 않고, 그 뒤 줄이 줄었으면 다시 만든다.
    world.db.exec("DELETE FROM shares WHERE id LIKE 'seed1%'");
    expect((await create(world, { ...LIST, name: "넘침" })).status).toBe(429);
    world.now += 11 * 60 * 1000;
    expect((await create(world, { ...LIST, name: "넘침" })).status).toBe(200);
  });

  it("그날 첫 링크와 100개마다 1년 넘게 안 연 링크를 50개까지 지운다", async () => {
    const world = createWorld(OPEN);
    const expired = START - SHARE_KEEP_MS - DAY_MS;
    seed(world, SHARES_CLEAN_LIMIT + 10, expired, expired, "old");
    seed(world, 5, expired, START - SHARE_KEEP_MS + DAY_MS, "alive");
    const oldRows = () => shares(world).filter((row) => String(row.id).startsWith("old")).length;

    await create(world, { ...LIST, name: "첫 링크" });
    await world.settle();
    expect(oldRows()).toBe(10);
    await create(world, { ...LIST, name: "둘째" });
    await world.settle();
    expect(oldRows()).toBe(10);

    // 오늘 만든 수가 100이 되는 다음 링크에서 다시 지운다.
    seed(world, SHARES_CLEAN_EVERY - 2, START, START, "today");
    await create(world, { ...LIST, name: "101번째" });
    await world.settle();
    expect(oldRows()).toBe(0);
    expect(shares(world).filter((row) => String(row.id).startsWith("alive"))).toHaveLength(5);
  });

  it("표가 없거나 D1 이 실패하면 503", async () => {
    const world = createWorld(OPEN);
    world.db.exec("DROP TABLE shares");
    expect((await create(world)).status).toBe(503);
    expect(log).toHaveBeenCalledWith("public share_failed db_no_table");

    const broken = createWorld(OPEN);
    broken.env.DB = { prepare: () => { throw new Error("D1_ERROR"); }, batch: async () => [] } as Db;
    expect((await create(broken)).status).toBe(503);
    expect(log).toHaveBeenCalledWith("public share_failed unexpected");
  });
});

describe("GET /s/{id}", () => {
  async function made(world: World, body: unknown = LIST) {
    return idOf(await create(world, body));
  }

  it("미리보기 태그와 함께 200 HTML 을 주고, 긴 링크(/list?p=…&n=…)로 넘긴다", async () => {
    const world = createWorld(OPEN);
    const id = await made(world);
    const response = await opener(world).open(`/s/${id}`, { headers: { Cookie: "gaodelink_session=abc" } });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Robots-Tag")).toBe("noindex");
    expect(response.headers.get("Set-Cookie")).toBeNull();
    const html = await response.text();

    expect(ogOf(html, "og:title")).toBe("상하이 & 베이징 · 2곳");
    expect(html).toContain('content="상하이 &#38; 베이징 · 2곳"');
    expect(html).toContain("<title>상하이 &#38; 베이징 · 2곳</title>");
    expect(ogOf(html, "og:description")).toContain("2곳");
    expect(ogOf(html, "og:url")).toBe(`${ORIGIN}/s/${id}`);
    expect(ogOf(html, "og:image")).toBe(`${ORIGIN}/share.png`);
    expect(html).toContain('<meta name="robots" content="noindex">');

    const target = targetOf(html);
    expect(target).toBe(buildShareUrl(ORIGIN, KEYS, LIST.name));
    const url = new URL(target);
    expect(url.pathname).toBe("/list");
    expect(url.searchParams.get("p")).toBe(KEYS.join(","));
    expect(url.searchParams.get("n")).toBe(LIST.name);

    // 넘기는 코드는 정해 둔 한 줄뿐이고, CSP 는 그 한 줄만 허락한다.
    const scripts = [...html.matchAll(/<script>([^<]*)<\/script>/g)].map((match) => match[1]);
    expect(scripts).toEqual(['location.replace(document.getElementById("open").href)']);
    const hash = createHash("sha256").update(scripts[0]).digest("base64");
    expect(response.headers.get("Content-Security-Policy")).toContain(`script-src 'sha256-${hash}'`);
  });

  it("이름이 없으면 '고덕링크 리스트', 공개를 내린 장소는 빼고 센다", async () => {
    const world = createWorld(OPEN);
    const id = await made(world, { name: "", keys: KEYS });
    world.db.exec(
      `UPDATE shares SET place_keys = '["beijing/798-art-district","nowhere/gone","shanghai/shanghai-yangs-dumpling"]'`
    );
    const html = await (await opener(world).open(`/s/${id}`)).text();
    expect(ogOf(html, "og:title")).toBe("고덕링크 리스트 · 2곳");
    expect(new URL(targetOf(html)).searchParams.get("p")).toBe("beijing/798-art-district,shanghai/xiaoyang-shengjian");
    expect(new URL(targetOf(html)).searchParams.has("n")).toBe(false);
  });

  it("이름에 든 코드는 글자로만 보인다", async () => {
    const world = createWorld(OPEN);
    const name = `"><script>alert(1)</script>'<img src=x onerror=alert(1)>`;
    const id = await made(world, { name, keys: KEYS });
    const stored = String(shares(world)[0].name);
    expect(stored).toBe(Array.from(name).slice(0, 30).join(""));
    // 표에 직접 넣은 값도 다시 다듬고 이스케이프한다.
    world.db.exec(`UPDATE shares SET name = '<img src=x onerror=alert(1)>'`);
    const html = await (await opener(world).open(`/s/${id}`)).text();
    expect(html).not.toContain("<img");
    expect(html).not.toContain("alert(1)</script>");
    expect(html.match(/<script>/g)).toHaveLength(1);
    expect(ogOf(html, "og:title")).toBe("<img src=x onerror=alert(1)> · 2곳");

    const first = createWorld(OPEN);
    const firstId = await made(first, { name, keys: KEYS });
    const firstHtml = await (await opener(first).open(`/s/${firstId}`)).text();
    expect(firstHtml).not.toContain("<script>alert");
    expect(firstHtml.match(/<script>/g)).toHaveLength(1);
    expect(firstHtml).toContain("&#34;&#62;&#60;script&#62;alert(1)");
  });

  it("last_opened_at 은 30일에 한 번만 고친다", async () => {
    const world = createWorld(OPEN);
    const id = await made(world);
    const { open, settle } = opener(world);
    const openedAt = () => shares(world)[0].last_opened_at;

    world.now = START + SHARE_TOUCH_AFTER_MS - 1;
    expect((await open(`/s/${id}`)).status).toBe(200);
    await settle();
    expect(openedAt()).toBe(START);

    world.now = START + SHARE_TOUCH_AFTER_MS;
    await open(`/s/${id}`);
    await settle();
    expect(openedAt()).toBe(world.now);

    const touched = world.now;
    world.now = touched + DAY_MS;
    await open(`/s/${id}`);
    await settle();
    expect(openedAt()).toBe(touched);
  });

  it("없는 링크와 틀린 주소는 첫 화면 링크가 있는 404 HTML", async () => {
    const world = createWorld(OPEN);
    const id = await made(world);
    world.db.exec(`INSERT INTO shares VALUES ('abcdefghjk', '', '["nowhere/gone"]', ${START}, ${START})`);
    const { open } = opener(world);
    for (const path of [
      "/s/0000000000",
      "/s/abcdefghjk",
      "/s/short",
      "/s/abcdefghij",
      `/s/${id}x`,
      `/s/${id}/more`,
      "/s/..%2f..%2f",
      "/s/",
    ]) {
      const response = await open(path);
      expect(response.status, path).toBe(404);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      const html = await response.text();
      expect(html).toContain('<a href="/">');
      expect(html).not.toContain("<script>");
    }
    // 대문자로 바뀐 주소나 끝의 / 는 연다. 다른 방식의 요청과 다른 주소는 받지 않는다.
    expect((await open(`/s/${id.toUpperCase()}`)).status).toBe(200);
    expect((await open(`/s/${id}/`)).status).toBe(200);
    expect((await open(`/s/${id}`, { method: "POST" })).status).toBe(404);
    const other = await openShare(new Request(`https://preview.list.example/s/${id}`), world.env, {
      now: () => world.now,
      waitUntil: () => {},
      fetch: () => Promise.reject(new Error("no")),
    });
    expect(other.status).toBe(404);
  });

  it("표가 없거나 D1 이 실패하거나 설정이 없으면 '잠시 뒤 다시 열어 주세요' 503", async () => {
    const world = createWorld(OPEN);
    const id = await made(world);
    world.db.exec("DROP TABLE shares");
    const down = await opener(world).open(`/s/${id}`);
    expect(down.status).toBe(503);
    expect(down.headers.get("Cache-Control")).toBe("no-store");
    const html = await down.text();
    expect(html).toContain("잠시 뒤 다시 열어 주세요");
    expect(html).toContain(`<a href="/s/${id}">`);
    expect(log).toHaveBeenCalledWith("public failed share_open db_no_table");

    world.env.DB = { prepare: () => { throw new Error("D1_ERROR"); }, batch: async () => [] } as Db;
    expect((await opener(world).open(`/s/${id}`)).status).toBe(503);
    world.env.DB = undefined;
    const unset = await opener(world).open(`/s/${id}`);
    expect(unset.status).toBe(503);
    expect(await unset.text()).toContain("잠시 뒤 다시 열어 주세요");
  });
});
