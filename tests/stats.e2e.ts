import { expect, test, type Page } from "@playwright/test";

// 한국 2027-01-05(화) 낮 12시. 세기를 켠 날 설정이 없는 빌드라 2026-12-23부터 한 번에 묻는다.
const NOW = new Date("2027-01-05T03:00:00Z");
const SKIP = "이 브라우저로 들어온 것은 빼고 세기";

const row = (day: string, kind: string, source: string, total: number, browsers: [number, number, number]) => ({
  day,
  kind,
  source,
  total,
  day_browsers: browsers[0],
  month_browsers: browsers[1],
  all_browsers: browsers[2],
});

const DATA = {
  days: [
    row("2026-12-30", "visit", "other", 20, [18, 18, 10]),
    row("2027-01-03", "visit", "kakao", 50, [40, 10, 5]),
    row("2027-01-04", "open", "link", 3, [3, 2, 2]),
    row("2027-01-05", "visit", "instagram", 1234, [980, 300, 120]),
    row("2027-01-05", "share", "other", 7, [5, 3, 2]),
  ],
  stoppedDays: [] as string[],
};

// Next 의 길 안내(__next-route-announcer__)도 alert 라 이 화면 안에서만 찾는다.
const alertOf = (page: Page) => page.locator("[data-stats]").getByRole("alert");

/** /api/stats 에 대신 답한다. 받은 요청 주소를 모아 둔다. */
async function answer(page: Page, status: number, json: unknown): Promise<URL[]> {
  const asked: URL[] = [];
  await page.clock.setFixedTime(NOW);
  await page.route(
    (url) => url.pathname === "/api/stats",
    (route) => {
      asked.push(new URL(route.request().url()));
      return route.fulfill({ status, json });
    }
  );
  return asked;
}

test("the owner sees counts and browsers, never people", async ({ page }) => {
  const asked = await answer(page, 200, DATA);
  await page.goto("/stats");

  const visit = page.getByRole("region", { name: "방문", exact: true });
  await expect(visit).toContainText("오늘1,234회980 브라우저");
  await expect(visit).toContainText("이번 달1,284회310 브라우저");
  await expect(visit).toContainText("전체1,304회135 브라우저");
  const share = page.getByRole("region", { name: "공유", exact: true });
  await expect(share).toContainText("오늘7회5 브라우저");
  await expect(share).toContainText("공유창에 넘긴 것과 링크 복사까지 셉니다. 실제로 보냈는지는 알 수 없어요.");
  await expect(page.getByRole("region", { name: "받은 링크 열기" })).toContainText("이번 달3회2 브라우저");

  const sources = page.getByRole("region", { name: "이번 달 온 곳" });
  await expect(sources.getByRole("row", { name: /^인스타그램/ })).toContainText("1,234");
  // 12월 30일 방문은 이번 달이 아니다.
  await expect(sources.getByRole("row", { name: /^그 밖/ })).toHaveText(/^그 밖070$/);

  const recent = page.getByRole("region", { name: "최근 14일" });
  await expect(recent.getByRole("row")).toHaveCount(15);
  await expect(recent.getByRole("row").nth(1)).toHaveText("1.5 화1,23470");
  await expect(page.getByText("2026년 12월 23일부터")).toBeVisible();

  const text = await page.locator("[data-stats]").innerText();
  expect(text).toContain("브라우저");
  expect(text).not.toContain("명");
  await expect(page.getByText("무료 한도")).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  expect(asked.map((url) => [url.searchParams.get("from"), url.searchParams.get("to")])).toEqual([
    ["2026-12-23", "2027-01-05"],
  ]);
});

test("stopped days are named", async ({ page }) => {
  await answer(page, 200, { ...DATA, stoppedDays: ["2027-01-04", "2026-12-31"] });
  await page.goto("/stats");
  await expect(page.getByRole("note")).toHaveText(
    "이날은 무료 한도를 지키려고 일부를 세지 않았어요: 2026년 12월 31일, 1월 4일"
  );
});

test("signed out: asks for the operator's kakao login", async ({ page }) => {
  await answer(page, 401, { error: "signed_out" });
  await page.goto("/stats");
  await expect(alertOf(page)).toContainText("운영자 카카오 계정으로 로그인해야 볼 수 있어요");
  await expect(page.getByRole("link", { name: "카카오 로그인" })).toHaveAttribute("href", "/api/auth/kakao/start");
  await expect(page.getByLabel(SKIP)).toHaveCount(0);
});

test("another account sees no numbers", async ({ page }) => {
  await answer(page, 403, { error: "not_owner" });
  await page.goto("/stats");
  await expect(alertOf(page)).toHaveText("이 계정은 볼 수 없어요");
  await expect(page.getByRole("region", { name: "방문", exact: true })).toHaveCount(0);
});

test("server trouble says so", async ({ page }) => {
  await answer(page, 503, { error: "not_ready" });
  await page.goto("/stats");
  await expect(alertOf(page)).toHaveText("숫자를 불러오지 못했어요");

  await page.unrouteAll();
  await page.route(
    (url) => url.pathname === "/api/stats",
    (route) => route.abort()
  );
  await page.reload();
  await expect(alertOf(page)).toHaveText("숫자를 불러오지 못했어요");
});

test("the skip switch stays after reload", async ({ page }) => {
  await answer(page, 200, DATA);
  await page.goto("/stats");
  await page.getByLabel(SKIP).check();
  expect(await page.evaluate(() => localStorage.getItem("gaodelink:count-skip"))).toBe("1");
  await page.reload();
  await expect(page.getByLabel(SKIP)).toBeChecked();
  await page.getByLabel(SKIP).uncheck();
  await page.reload();
  await expect(page.getByLabel(SKIP)).not.toBeChecked();
  expect(await page.evaluate(() => localStorage.getItem("gaodelink:count-skip"))).toBeNull();
});

test("fits a phone without sideways scroll", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "폰(Pixel 7)에서만");
  await answer(page, 200, { ...DATA, stoppedDays: ["2027-01-04"] });
  for (const width of [412, 360]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/stats");
    await expect(page.getByRole("region", { name: "최근 14일" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  }
});

test("robots.txt keeps /stats and short links out of search", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /stats");
  expect(robots).toContain("Disallow: /s/");
});
