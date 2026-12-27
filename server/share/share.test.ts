import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, ORIGIN, START } from "../account/testing";
import { DAY_MS } from "../account/sessions";
import { COUNTS_PER_ROW } from "./counts";
import { KEEP_MS, NEW_SHARES_PER_DAY } from "./shares";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

const KEYS = ["dalian/xi-ding", "shanghai/the-bund"];
type World = ReturnType<typeof createWorld>;
type Browser = ReturnType<World["browser"]>;

const share = (browser: Browser, body: unknown = { name: "대련 여행", keys: KEYS }) =>
  browser.write("POST", "/api/share", body);
const idOf = async (response: Response) => ((await response.json()) as { id: string }).id;
const shares = (world: World) => world.db.rows("SELECT * FROM shares");

describe("로그인 없이 만드는 짧은 공유 링크", () => {
  it("누구나 만들고, 열면 같은 장소와 이름의 리스트로 간다", async () => {
    const world = createWorld();
    const response = await share(world.browser());
    expect(response.status).toBe(200);
    const id = await idOf(response);
    expect(id).toMatch(/^[0-9a-hjkmnp-tv-z]{10}$/);

    const opened = await world.browser().get(`/s/${id}`);
    expect(opened.status).toBe(200);
    expect(opened.headers.get("Set-Cookie")).toBeNull();
    const html = await opened.text();
    const target = new URL(/id="open" href="([^"]+)"/.exec(html)![1].replace(/&#38;/g, "&"));
    expect(target.origin + target.pathname).toBe(`${ORIGIN}/list`);
    expect(target.searchParams.get("p")).toBe(KEYS.join(","));
    expect(target.searchParams.get("n")).toBe("대련 여행");
    expect(html).toContain('property="og:title" content="대련 여행 (2곳)"');
  });

  it("같은 리스트는 같은 주소라 여러 번 눌러도 한 줄이다", async () => {
    const world = createWorld();
    const first = await idOf(await share(world.browser()));
    expect(await idOf(await share(world.browser()))).toBe(first);
    expect(shares(world)).toHaveLength(1);
    expect(await idOf(await share(world.browser(), { name: "", keys: KEYS }))).not.toBe(first);
    expect(shares(world)).toHaveLength(2);
  });

  it("누가 만들었는지 적지 않는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    await browser.join();
    await share(browser);
    expect(Object.keys(shares(world)[0]).sort()).toEqual(["id", "last_opened_at", "name", "place_keys"]);
  });

  it("이름에 든 코드가 미리보기 화면에서 돌지 않는다", async () => {
    const world = createWorld();
    const id = await idOf(await share(world.browser(), { name: '"><script>x</script>', keys: KEYS }));
    const html = await (await world.browser().get(`/s/${id}`)).text();
    expect(html).not.toContain("<script>x");
    expect(html.match(/<script>/g)).toHaveLength(1);
  });

  it("틀린 값, 다른 사이트의 요청은 받지 않는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    for (const body of [{}, { name: "a", keys: [] }, { name: "a", keys: ["<b>"] }, { name: 1, keys: KEYS }]) {
      expect((await share(browser, body)).status).toBe(400);
    }
    const other = await browser.write("POST", "/api/share", { name: "", keys: KEYS }, { Origin: "https://evil.example" });
    expect(other.status).toBe(403);
    expect(shares(world)).toHaveLength(0);
  });

  it("켜는 날 전이나 날짜가 없으면 만들지 않는다", async () => {
    for (const from of [undefined, "", "2026-12-23"]) {
      const world = createWorld({ NEXT_PUBLIC_SHARE_LINKS_FROM: from });
      expect((await share(world.browser())).status).toBe(404);
      expect(shares(world)).toHaveLength(0);
    }
  });

  it("하루에 만들 수 있는 만큼을 넘으면 새 링크만 막고, 다음 날 다시 된다", async () => {
    const world = createWorld();
    const known = await idOf(await share(world.browser()));
    world.db.exec(`UPDATE daily_counts SET total = ${NEW_SHARES_PER_DAY} WHERE kind = 'made'`);
    expect((await share(world.browser(), { name: "새것", keys: KEYS })).status).toBe(429);
    expect(await idOf(await share(world.browser()))).toBe(known);
    world.now += DAY_MS;
    expect((await share(world.browser(), { name: "새것", keys: KEYS })).status).toBe(200);
  });

  it("1년 넘게 아무도 열지 않은 링크만 지운다", async () => {
    const world = createWorld();
    const opened = await idOf(await share(world.browser(), { name: "연 것", keys: KEYS }));
    const forgotten = await idOf(await share(world.browser(), { name: "잊은 것", keys: KEYS }));
    world.now = START + KEEP_MS / 2;
    await world.browser().get(`/s/${opened}`);
    await world.settle();
    world.now = START + KEEP_MS + DAY_MS;
    await share(world.browser(), { name: "새것", keys: KEYS });
    await world.settle();
    expect((await world.browser().get(`/s/${opened}`)).status).toBe(200);
    expect((await world.browser().get(`/s/${forgotten}`)).status).toBe(404);
  });

  it("없는 주소는 404, 데이터베이스가 멈추면 다시 열라고 한다", async () => {
    const world = createWorld();
    const id = await idOf(await share(world.browser()));
    for (const path of ["/s/0000000000", "/s/short", "/s/..%2f..%2f", "/s/"]) {
      expect((await world.browser().get(path)).status).toBe(404);
    }
    world.db.exec("DROP TABLE shares");
    const down = await world.browser().get(`/s/${id}`);
    expect(down.status).toBe(503);
    expect(await down.text()).toContain("링크는 그대로 쓸 수 있어요");
    expect((await share(world.browser())).status).toBe(500);
  });
});

describe("방문과 공유 세기", () => {
  const add = (browser: Browser, kind: string, source: string, first: string) =>
    browser.write("POST", "/api/count", { kind, source, first });
  const rows = (world: World) =>
    world.db.rows("SELECT * FROM daily_counts ORDER BY kind, source").map((row) => Object.values(row));

  it("날짜마다 합계만 더한다", async () => {
    const world = createWorld();
    for (const first of ["ever", "month", "day", "no"]) await add(world.browser(), "visit", "instagram", first);
    await add(world.browser(), "share", "kakao", "ever");
    expect(rows(world)).toEqual([
      ["2026-12-22", "share", "other", 1, 1, 1, 1],
      ["2026-12-22", "visit", "instagram", 4, 3, 2, 1],
    ]);
  });

  it("모르는 값은 받지 않고, 하루에 세는 만큼을 넘으면 더 쓰지 않는다", async () => {
    const world = createWorld();
    const browser = world.browser();
    for (const bad of [["made", "other", "no"], ["visit", "https://a.example", "no"], ["visit", "other", "x"]]) {
      expect((await add(browser, bad[0], bad[1], bad[2])).status).toBe(400);
    }
    await add(browser, "visit", "other", "no");
    world.db.exec(`UPDATE daily_counts SET total = ${COUNTS_PER_ROW}`);
    expect((await add(browser, "visit", "other", "ever")).status).toBe(200);
    expect(rows(world)).toEqual([["2026-12-22", "visit", "other", COUNTS_PER_ROW, 0, 0, 0]]);
  });

  it("숫자는 운영자 계정으로 로그인했을 때만 보인다", async () => {
    const world = createWorld();
    const owner = world.browser();
    await owner.join();
    const id = (await owner.me()).user.id as string;
    await add(world.browser(), "visit", "search", "ever");

    expect((await world.browser().get("/api/stats")).status).toBe(401);
    for (const setting of [undefined, "", id.slice(0, 7), "00000000"]) {
      world.env.STATS_OWNER = setting;
      expect((await owner.get("/api/stats")).status).toBe(404);
    }
    world.env.STATS_OWNER = id.slice(0, 8);
    const response = await owner.get("/api/stats");
    expect(response.status).toBe(200);
    expect((await response.json()).totals.visit.today).toEqual({ count: 1, browsers: 1 });

    world.kakaoId = "4000000002";
    const other = world.browser();
    await other.join();
    expect((await other.get("/api/stats")).status).toBe(404);
  });
});
