import { expect, test } from "@playwright/test";

test("a place with a post shows a review link in the city list, others do not", async ({ page }) => {
  await page.goto("/shanghai/food/");
  const link = page.locator('article a[href="/blog/shanghai-xinq-kaoba"]');
  await expect(link).toBeVisible();
  await expect(link).toHaveAccessibleName(/가 본 후기 읽기/);
  const cards = page.locator("article");
  const total = await cards.count();
  const withLinks = await page.getByRole("link", { name: /가 본 후기 읽기/ }).count();
  expect(withLinks).toBeGreaterThan(0);
  expect(withLinks).toBeLessThan(total);
});

test("place detail lists its posts and links to them", async ({ page }) => {
  await page.goto("/harbin/place/laochujia-dongbei-cuisine/");
  const section = page.getByRole("region", { name: "가 본 후기" });
  await expect(section).toBeVisible();
  await section.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/blog\/harbin-laochujia/);
});

test("a place without posts has no review section", async ({ page }) => {
  await page.goto("/shanghai/place/shanghai-the-bund/");
  await expect(page.getByRole("region", { name: "가 본 후기" })).toHaveCount(0);
});

test("inside a post, the place card does not link back to the same post", async ({ page }) => {
  await page.goto("/blog/harbin-laochujia");
  await expect(page.getByRole("link", { name: /가 본 후기 읽기/ })).toHaveCount(0);
});
