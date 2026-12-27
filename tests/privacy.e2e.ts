import { expect, test } from "@playwright/test";

test("the privacy page is reachable from the home page and the login sheet, and has no blanks left", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "개인정보 처리방침" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "개인정보 처리방침" })).toBeVisible();
  await expect(page.getByText("초안입니다.")).toHaveCount(0);
  await expect(page.getByText(/이 방침은 \d{4}년 \d{1,2}월 \d{1,2}일부터 적용합니다/)).toBeVisible();
  await expect(page.locator("article")).not.toContainText("[");
  await expect(page.getByText("개인정보 보호책임자: 시험운영자")).toBeVisible();
  await expect(page.getByText("연락처: 시험연락처")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  // 폰에서 표가 옆으로 넘치지 않는다.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.goto("/list");
  await page.getByRole("region", { name: "계정" }).getByRole("button").click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "개인정보 처리방침" })).toHaveAttribute("href", "/privacy");
});

test("the privacy page announces dated changes and says what is counted", async ({ page }) => {
  await page.goto("/privacy");
  await expect(page.getByText(/2026년 1월 1일부터: 로그인하지 않고 만든 공유 링크도/)).toBeVisible();
  await expect(page.getByText(/2026년 1월 2일부터: 방문 통계를 보려고 구글 애널리틱스를 쓰고/)).toBeVisible();
  await expect(page.getByText(/하루 합계와 들어온 곳의 종류/)).toBeVisible();
  await expect(page.getByRole("cell", { name: /^Google LLC/ })).toBeVisible();
});
