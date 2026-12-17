import { expect, test } from "@playwright/test";

test("blog list filters posts by kind", async ({ page }) => {
  await page.goto("/blog");
  const cards = page.locator("main ul > li");
  const all = await cards.count();
  expect(all).toBeGreaterThan(3);
  await page.getByRole("button", { name: "준비·실용" }).click();
  await expect(page.getByRole("button", { name: "준비·실용" })).toHaveAttribute("aria-pressed", "true");
  const practical = await cards.count();
  expect(practical).toBeGreaterThan(0);
  expect(practical).toBeLessThan(all);
  await expect(cards.first()).toContainText("여행 준비");
  await page.getByRole("button", { name: "전체" }).click();
  await expect(cards).toHaveCount(all);
});

test("a visited-place post shows the info table above the place card", async ({ page }) => {
  await page.goto("/blog/harbin-laochujia");
  await expect(page.getByText("하얼빈 · 가 본 곳 후기")).toBeVisible();
  const table = page.locator("table.blog-info");
  await expect(table.getByRole("rowheader", { name: "주소", exact: true })).toBeVisible();
  await expect(table.locator('span.zh[lang="zh-CN"]').first()).toBeVisible();
  const tableBox = await table.boundingBox();
  const cardBox = await page.locator("article article").first().boundingBox();
  expect(tableBox!.y).toBeLessThan(cardBox!.y);
  // 대표 사진은 한 번만 나온다
  await expect(page.locator('img[src="/blog/harbin-laochujia/guobaorou.jpg"]')).toHaveCount(1);
});

test("the header links to the blog on phones and PCs", async ({ page }) => {
  await page.goto("/shanghai");
  const blog = page.getByRole("navigation", { name: "사이트 이동" }).getByRole("link", { name: "블로그", exact: true });
  await expect(blog).toBeVisible();
  await blog.click();
  await expect(page).toHaveURL(/\/blog\/?$/);
});
