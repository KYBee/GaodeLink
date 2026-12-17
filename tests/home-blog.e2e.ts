import { expect, test } from "@playwright/test";

test("home has a visible way into the blog: recent posts and a link to all posts", async ({ page }) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "직접 가 본 후기" });
  await expect(section).toBeVisible();
  const posts = section.locator('a[href^="/blog/"]');
  expect(await posts.count()).toBeGreaterThanOrEqual(3);
  await expect(posts.first()).toBeInViewport();
  await section.getByRole("link", { name: /블로그 전체 보기/ }).click();
  await expect(page).toHaveURL(/\/blog$/);
});
