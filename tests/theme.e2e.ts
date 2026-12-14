import { expect, test, type Page } from "@playwright/test";

const ink = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim());
const stored = (page: Page) => page.evaluate(() => localStorage.getItem("gaodelink:theme"));
const LIGHT = "#1f1a17";
const DARK = "#f3ece2";
const themeButton = (page: Page) => page.getByRole("button", { name: /화면으로 바꾸기/ });

test("the theme button is in the header on every main screen", async ({ page }) => {
  for (const path of ["/", "/dalian", "/dalian/food", "/dalian/place/xi-ding", "/list", "/search?q=훠궈", "/guide"]) {
    await page.goto(path);
    await expect(themeButton(page)).toBeVisible();
  }
});

test("one tap switches light to dark with no menu, and it is remembered after reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/dalian");
  expect(await ink(page)).toBe(LIGHT);
  await expect(themeButton(page)).toHaveAccessibleName(/어두운 화면으로 바꾸기/);
  await themeButton(page).click();
  await expect(page.getByRole("radiogroup")).toHaveCount(0);
  expect(await ink(page)).toBe(DARK);
  expect(await stored(page)).toBe("dark");
  await page.reload();
  expect(await ink(page)).toBe(DARK);
  await expect(themeButton(page)).toHaveAccessibleName(/밝은 화면으로 바꾸기 \(지금: 어두운 화면\)/);
});

test("on a dark phone the first tap switches to light, the next back to dark", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  expect(await ink(page)).toBe(DARK);
  await themeButton(page).click();
  expect(await ink(page)).toBe(LIGHT);
  expect(await stored(page)).toBe("light");
  await themeButton(page).click();
  expect(await ink(page)).toBe(DARK);
  expect(await stored(page)).toBe("dark");
});

test("a saved choice wins over the phone setting", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await themeButton(page).click();
  await page.emulateMedia({ colorScheme: "light" });
  expect(await ink(page)).toBe(DARK);
});

test("the theme button is big enough to tap", async ({ page }) => {
  await page.goto("/");
  expect((await themeButton(page).boundingBox())!.height).toBeGreaterThanOrEqual(44);
});

test("a saved dark choice applies before first paint (no flash)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("gaodelink:theme", "dark"));
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/", { waitUntil: "commit" });
  await page.waitForSelector("body");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
});
