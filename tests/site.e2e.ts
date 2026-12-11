import { expect, test } from "@playwright/test";

test("every place URL points search engines at one canonical address", async ({ page }) => {
  for (const path of ["/place/sh-0001", "/place/shanghai-the-bund", "/shanghai/place/shanghai-the-bund"]) {
    await page.goto(path);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical ?? "").pathname).toBe("/shanghai/place/shanghai-the-bund");
    await expect(page).toHaveTitle(/와이탄.*外滩.*고덕링크/);
  }
});

test("home search finds a place in any city and opens its detail page", async ({ page }) => {
  await page.goto("/");
  await page.getByPlaceholder(/전체 도시에서 검색/).fill("外滩");
  await page.getByRole("link", { name: /와이탄/ }).first().click();
  await expect(page).toHaveURL(/\/shanghai\/place\/shanghai-the-bund$/);
  await expect(page.getByRole("button", { name: "지도 열기", exact: true })).toBeVisible();
});

test("the sitemap lists canonical place pages and leaves out share redirects", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/shanghai/place/shanghai-the-bund</loc>");
  expect(xml).not.toContain("/go/");
});
