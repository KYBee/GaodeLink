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
  // 소제목 아래 사진이 대표 사진이면 제목 아래가 아니라 그 음식 설명 자리에 한 번만 나온다
  const cover = page.locator('img[src="/blog/harbin-laochujia/guobaorou.jpg"]');
  await expect(cover).toHaveCount(1);
  await expect(cover).toHaveAttribute("loading", "lazy");
  await expect(page.locator("article > figure").first().locator("img")).toHaveAttribute(
    "src",
    "/blog/harbin-laochujia/storefront.jpg",
  );
});

test("a cover placed before the first section heading stays under the title once", async ({ page }) => {
  await page.goto("/blog/harbin-tatoc");
  const cover = page.locator('img[src="/blog/harbin-tatoc/storefront.jpg"]');
  await expect(cover).toHaveCount(1);
  await expect(cover).toHaveAttribute("loading", "eager");
  await expect(page.locator("article > figure").first().locator("img")).toHaveAttribute(
    "src",
    "/blog/harbin-tatoc/storefront.jpg",
  );
});

test("the header links to the blog on phones and PCs", async ({ page }) => {
  await page.goto("/shanghai");
  const blog = page.getByRole("navigation", { name: "사이트 이동" }).getByRole("link", { name: "블로그", exact: true });
  await expect(blog).toBeVisible();
  await blog.click();
  await expect(page).toHaveURL(/\/blog\/?$/);
});
