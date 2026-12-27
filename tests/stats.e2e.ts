import { expect, test, type Page } from "@playwright/test";
import { summarizeCounts, type CountRow } from "../src/lib/counts";

const NOW = Date.UTC(2027, 0, 5, 3);
const row = (day: string, kind: CountRow["kind"], source: CountRow["source"], total: number, people: number): CountRow => ({
  day,
  kind,
  source,
  total,
  day_browsers: people,
  month_browsers: people,
  all_browsers: people,
});
const summary = summarizeCounts(
  [row("2027-01-05", "visit", "instagram", 1234, 980), row("2027-01-04", "share", "other", 7, 5)],
  NOW
);

const answer = (page: Page, status: number, json: unknown) =>
  page.route("**/api/stats", (route) => route.fulfill({ status, json }));

test("the owner sees people and counts, and it fits a phone", async ({ page }) => {
  await answer(page, 200, summary);
  await page.goto("/stats");
  await expect(page.getByRole("region", { name: "방문", exact: true })).toContainText("980명1,234번");
  await expect(page.getByRole("region", { name: "리스트 공유" })).toContainText("0명0번");
  await expect(page.getByRole("row", { name: /^인스타그램/ })).toContainText("980");
  await expect(page.getByRole("region", { name: "날짜별" }).getByRole("row")).toHaveCount(15);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.getByLabel("이 브라우저로 들어온 것은 빼고 세기").check();
  await page.reload();
  await expect(page.getByLabel("이 브라우저로 들어온 것은 빼고 세기")).toBeChecked();
});

test("others see no numbers", async ({ page }) => {
  await answer(page, 401, { error: "signed_out" });
  await page.goto("/stats");
  await expect(page.getByRole("link", { name: "내 리스트에서 로그인하기" })).toHaveAttribute("href", "/list");
  await page.unrouteAll();
  await answer(page, 404, { error: "not_found" });
  await page.reload();
  await expect(page.getByText("이 계정으로는 볼 수 없는 화면이에요.")).toBeVisible();
});
