import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld, ORIGIN, START } from "../account/testing";
import { DAY_MS, SESSION_MS } from "../account/sessions";
import { COUNT_BODY_MAX_BYTES, COUNT_WRITES_PER_DAY, COUNTS_PER_ROW } from "./limits";
import { handleApiRequest } from "./router";

let log: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  log = vi.spyOn(console, "log").mockImplementation(() => {});
});

// START 는 2026-12-22 12시(한국).
const OPEN = { NEXT_PUBLIC_COUNT_FROM: "2026-12-22" };
const VISIT = { kind: "visit", source: "instagram", first: "ever" };
type World = ReturnType<typeof createWorld>;
type Browser = ReturnType<World["browser"]>;

const send = (browser: Browser, body: unknown = VISIT, headers: Record<string, string> = {}) =>
  browser.write("POST", "/api/public/count", body, headers);
const rows = (world: World) => world.db.rows("SELECT * FROM daily_counts ORDER BY day, kind, source");
const seed = (world: World, day: string, kind: string, source: string, total: number) =>
  world.db.exec(`INSERT INTO daily_counts VALUES ('${day}', '${kind}', '${source}', ${total}, 0, 0, 0)`);

describe("POST /api/public/count", () => {
  it("204 를 주고, 한국 날짜 한 줄에 건수와 처음 온 브라우저 수를 더한다", async () => {
    const world = createWorld(OPEN);
    const browser = world.browser();
    for (const first of ["ever", "month", "day", "no"]) {
      const response = await send(browser, { ...VISIT, first });
      expect(response.status).toBe(204);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(response.headers.get("Set-Cookie")).toBeNull();
    }
    await send(browser, { kind: "share", source: "other", first: "day" });
    expect(rows(world)).toEqual([
      { day: "2026-12-22", kind: "share", source: "other", total: 1, day_browsers: 1, month_browsers: 0, all_browsers: 0 },
      {
        day: "2026-12-22",
        kind: "visit",
        source: "instagram",
        total: 4,
        day_browsers: 3,
        month_browsers: 2,
        all_browsers: 1,
      },
    ]);
  });

  it("날짜는 한국 날짜로 적는다", async () => {
    const world = createWorld(OPEN);
    world.now = Date.UTC(2026, 11, 22, 15, 0, 0);
    await send(world.browser());
    expect(rows(world).map((row) => row.day)).toEqual(["2026-12-23"]);
  });

  it("로그인 스위치가 꺼져 있어도 세고, 로그인한 브라우저의 쿠키는 읽지도 고치지도 않는다", async () => {
    const world = createWorld(OPEN);
    const browser = world.browser();
    await browser.join();
    const [before] = world.db.rows("SELECT expires_at FROM sessions");
    // 세션 쿠키를 읽었다면 기한을 늘리고 쿠키를 다시 심었을 때다.
    world.now = START + SESSION_MS - DAY_MS;
    world.env.NEXT_PUBLIC_ACCOUNT_PROVIDERS = "";
    const response = await send(browser);
    expect(response.status).toBe(204);
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(world.db.rows("SELECT expires_at FROM sessions")).toEqual([before]);
    expect(rows(world)).toHaveLength(1);
  });

  it("다른 사이트, JSON 이 아닌 것, 1KB 넘는 본문, 정해 둔 값이 아닌 것은 받지 않는다", async () => {
    const world = createWorld(OPEN);
    const browser = world.browser();
    expect((await send(browser, VISIT, { Origin: "https://evil.example" })).status).toBe(403);
    expect(
      (await browser.send("POST", "/api/public/count", { headers: { "Content-Type": "application/json" }, body: "{}" }))
        .status
    ).toBe(403);
    expect((await send(browser, VISIT, { "Content-Type": "text/plain" })).status).toBe(400);
    const big = { ...VISIT, pad: "x".repeat(COUNT_BODY_MAX_BYTES) };
    expect((await send(browser, big)).status).toBe(413);
    for (const body of [
      "not json",
      "[]",
      {},
      { kind: "visit", first: "ever" },
      { ...VISIT, kind: "made" },
      { ...VISIT, source: "https://evil.example" },
      { ...VISIT, first: "yes" },
      { ...VISIT, kind: 1 },
    ]) {
      expect((await send(browser, body)).status).toBe(400);
    }
    expect((await browser.get("/api/public/count")).status).toBe(404);
    expect((await browser.write("POST", "/api/public/nothing", VISIT)).status).toBe(404);
    expect(rows(world)).toHaveLength(0);
  });

  it("켜는 날 전이거나 날짜가 없거나 틀리면 204 만 주고 적지 않는다", async () => {
    for (const from of [undefined, "", "2026-12-23", "2026-02-30", "곧"]) {
      const world = createWorld({ NEXT_PUBLIC_COUNT_FROM: from });
      expect((await send(world.browser())).status).toBe(204);
      expect(rows(world)).toHaveLength(0);
    }
    const world = createWorld({ NEXT_PUBLIC_COUNT_FROM: "2026-12-23" });
    world.now = Date.UTC(2026, 11, 22, 15, 0, 0);
    await send(world.browser());
    expect(rows(world)).toHaveLength(1);
  });

  it("한 줄은 하루 5,000번까지만 더한다", async () => {
    const world = createWorld(OPEN);
    seed(world, "2026-12-22", "visit", "instagram", COUNTS_PER_ROW - 1);
    for (let i = 0; i < 3; i += 1) expect((await send(world.browser())).status).toBe(204);
    await send(world.browser(), { ...VISIT, source: "kakao" });
    expect(rows(world).map((row) => [row.source, row.total])).toEqual([
      ["instagram", COUNTS_PER_ROW],
      ["kakao", 1],
    ]);
  });

  it("그날(UTC) 숫자 쪽 쓰기가 2만 줄에 닿으면 멈추고, 다음 UTC 날에 다시 센다", async () => {
    const world = createWorld(OPEN);
    // UTC 12-22 에 걸친 한국 날짜는 12-22 와 12-23 이다. 12-21 은 합에 넣지 않는다.
    seed(world, "2026-12-21", "visit", "other", COUNT_WRITES_PER_DAY);
    seed(world, "2026-12-22", "visit", "other", COUNT_WRITES_PER_DAY - 1);
    await send(world.browser());
    expect(rows(world)).toHaveLength(3);
    await send(world.browser(), { ...VISIT, source: "kakao" });
    expect(rows(world)).toHaveLength(3);

    world.now = Date.UTC(2026, 11, 23, 0, 0, 0);
    await send(world.browser(), { ...VISIT, source: "kakao" });
    expect(rows(world).filter((row) => row.source === "kakao")).toEqual([
      expect.objectContaining({ day: "2026-12-23", total: 1 }),
    ]);
  });

  it("표가 없거나 D1 이 실패해도 204 로 조용히 넘긴다", async () => {
    const world = createWorld(OPEN);
    world.db.exec("DROP TABLE daily_counts");
    expect((await send(world.browser())).status).toBe(204);
    expect(log).toHaveBeenCalledWith("public count_failed db_no_table");
  });

  it("DB 나 APP_ORIGIN 이 없거나 다른 주소로 오면 404", async () => {
    for (const overrides of [{ DB: undefined }, { APP_ORIGIN: undefined }]) {
      const world = createWorld({ ...OPEN, ...overrides });
      expect((await send(world.browser())).status).toBe(404);
    }
    const world = createWorld(OPEN);
    const request = new Request("https://preview.list.example/api/public/count", {
      method: "POST",
      headers: { Origin: ORIGIN, "Content-Type": "application/json" },
      body: JSON.stringify(VISIT),
    });
    const deps = { now: () => START, fetch: () => Promise.reject(new Error("no")), waitUntil: () => {} };
    expect((await handleApiRequest(request, world.env, deps)).status).toBe(404);
    expect(rows(world)).toHaveLength(0);
  });
});
