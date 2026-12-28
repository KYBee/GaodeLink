import { beforeEach, describe, expect, it, vi } from "vitest";
import { createWorld } from "../account/testing";
import { COUNT_WRITES_PER_DAY, COUNTS_PER_ROW, STATS_MAX_DAYS } from "./limits";
import { addDays } from "./day";

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
});

type World = ReturnType<typeof createWorld>;
const RANGE = "/api/stats?from=2026-12-01&to=2026-12-31";
const seed = (world: World, day: string, kind: string, source: string, total: number, browsers = [0, 0, 0]) =>
  world.db.exec(`INSERT INTO daily_counts VALUES ('${day}', '${kind}', '${source}', ${total}, ${browsers.join(", ")})`);

/** 한 줄 한도에 닿지 않게 여러 줄(온 곳)로 나눠 그날 합계를 total 로 만든다. */
function seedDay(world: World, day: string, total: number) {
  const sources = ["instagram", "kakao", "search", "link", "other"];
  for (let left = total, i = 0; left > 0; i += 1) {
    const part = Math.min(left, COUNTS_PER_ROW - 1);
    seed(world, day, i < sources.length ? "visit" : "open", sources[i % sources.length], part);
    left -= part;
  }
}

/** 가입한 브라우저 하나. owner 이면 그 사람의 내부 계정 ID 전체를 STATS_OWNER_ID 에 넣는다. */
async function member(owner = true) {
  const world = createWorld();
  const browser = world.browser();
  await browser.join();
  const id = String(world.db.rows("SELECT id FROM users")[0].id);
  if (owner) world.env.STATS_OWNER_ID = id;
  return { world, browser, id };
}

describe("GET /api/stats", () => {
  it("운영자에게 기간 안의 줄과 멈춘 날을 주고, 캐시하지 않는다", async () => {
    const { world, browser } = await member();
    seed(world, "2026-11-30", "visit", "other", 9);
    seed(world, "2026-12-02", "visit", "instagram", 7, [5, 3, 1]);
    seed(world, "2026-12-01", "share", "other", 2, [2, 1, 1]);
    seed(world, "2027-01-01", "open", "link", 1);
    const response = await browser.get(RANGE);
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({
      days: [
        { day: "2026-12-01", kind: "share", source: "other", total: 2, day_browsers: 2, month_browsers: 1, all_browsers: 1 },
        {
          day: "2026-12-02",
          kind: "visit",
          source: "instagram",
          total: 7,
          day_browsers: 5,
          month_browsers: 3,
          all_browsers: 1,
        },
      ],
      stoppedDays: [],
    });
  });

  it("한 줄이 하루 몫에 닿은 날과, UTC 하루에 걸친 두 한국 날짜의 합이 한도에 닿은 날을 멈춘 날로 준다", async () => {
    const { world, browser } = await member();
    seed(world, "2026-12-05", "visit", "instagram", COUNTS_PER_ROW);
    seedDay(world, "2026-12-10", COUNT_WRITES_PER_DAY / 2);
    seedDay(world, "2026-12-11", COUNT_WRITES_PER_DAY / 2);
    // 이틀 떨어진 두 날은 한 UTC 날에 걸치지 않는다.
    seedDay(world, "2026-12-20", COUNT_WRITES_PER_DAY / 2);
    seedDay(world, "2026-12-22", COUNT_WRITES_PER_DAY / 2 - 1);
    // 기간 밖의 날과 짝을 이뤄도 기간 안의 날만 준다.
    seedDay(world, "2026-11-30", COUNT_WRITES_PER_DAY);
    const response = await browser.get(RANGE);
    expect((await response.json()).stoppedDays).toEqual(["2026-12-01", "2026-12-05", "2026-12-10", "2026-12-11"]);
  });

  it("로그인하지 않았으면 401", async () => {
    const world = createWorld({ STATS_OWNER_ID: "anything" });
    const response = await world.browser().get(RANGE);
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "signed_out" });
  });

  it("운영자 ID 가 비었거나, 다른 회원이거나, 앞 몇 글자만 같으면 403", async () => {
    const { world, browser, id } = await member(false);
    for (const owner of [undefined, "", "  ", id.slice(0, 8), `${id}x`, id.toUpperCase(), "other-member-id"]) {
      world.env.STATS_OWNER_ID = owner;
      const response = await browser.get(RANGE);
      expect(response.status).toBe(403);
      expect(await response.json()).toEqual({ error: "not_owner" });
    }
    world.env.STATS_OWNER_ID = ` ${id} `;
    expect((await browser.get(RANGE)).status).toBe(200);
  });

  it("다른 회원은 운영자 ID 가 있어도 볼 수 없다", async () => {
    const { world, id } = await member();
    const other = world.browser();
    world.kakaoId = "4000000002";
    await other.join();
    expect(world.db.rows("SELECT id FROM users")).toHaveLength(2);
    expect(world.env.STATS_OWNER_ID).toBe(id);
    expect((await other.get(RANGE)).status).toBe(403);
  });

  it("기간이 없거나, 날짜가 아니거나, 거꾸로거나, 92일을 넘으면 400", async () => {
    const { browser } = await member();
    const last = addDays("2026-10-01", STATS_MAX_DAYS - 1);
    expect((await browser.get(`/api/stats?from=2026-10-01&to=${last}`)).status).toBe(200);
    for (const query of [
      "",
      "?from=2026-12-01",
      "?to=2026-12-01",
      "?from=2026-12-1&to=2026-12-31",
      "?from=2026-02-30&to=2026-03-01",
      "?from=2026-12-31&to=2026-12-01",
      `?from=2026-10-01&to=${addDays(last, 1)}`,
    ]) {
      const response = await browser.get(`/api/stats${query}`);
      expect(response.status).toBe(400);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
    }
  });

  it("로그인을 쉬거나 꺼도 이미 로그인한 운영자는 본다", async () => {
    const { world, browser } = await member();
    for (const providers of ["paused", ""]) {
      world.env.NEXT_PUBLIC_ACCOUNT_PROVIDERS = providers;
      expect((await browser.get(RANGE)).status).toBe(200);
    }
  });

  it("표가 없으면 503, GET 이 아니면 404", async () => {
    const { world, browser } = await member();
    expect((await browser.write("POST", "/api/stats", {})).status).toBe(404);
    world.db.exec("DROP TABLE daily_counts");
    const response = await browser.get(RANGE);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_ready" });
  });
});
