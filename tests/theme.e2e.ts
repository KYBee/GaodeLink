import { expect, test, type Page } from "@playwright/test";

const ink = (page: Page) =>
  page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim());
const stored = (page: Page) => page.evaluate(() => localStorage.getItem("gaodelink:theme"));
const LIGHT = "#1f1a17";
const DARK = "#f3ece2";

async function choose(page: Page, label: string) {
  await page.getByRole("button", { name: /화면 모드 고르기/ }).click();
  await page.getByRole("radio", { name: label }).click();
}

test("the theme menu is in the header on every main screen", async ({ page }) => {
  for (const path of ["/", "/dalian", "/dalian/food", "/dalian/place/xi-ding", "/list", "/search?q=훠궈", "/guide"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: /화면 모드 고르기/ })).toBeVisible();
  }
});

test("the menu offers three choices with the current one checked", async ({ page }) => {
  await page.goto("/");
  const button = page.getByRole("button", { name: /화면 모드 고르기/ });
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.click();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const group = page.getByRole("radiogroup", { name: "화면 모드" });
  await expect(group.getByRole("radio")).toHaveText(["폰 설정 따르기", "밝은 화면", "어두운 화면"]);
  await expect(group.getByRole("radio", { name: "폰 설정 따르기" })).toHaveAttribute("aria-checked", "true");
  await expect(group.getByRole("radio", { name: "어두운 화면" })).toHaveAttribute("aria-checked", "false");
});

test("choosing dark on a light phone switches and remembers it after reload", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/dalian");
  expect(await ink(page)).toBe(LIGHT);
  await choose(page, "어두운 화면");
  expect(await ink(page)).toBe(DARK);
  expect(await stored(page)).toBe("dark");
  await page.reload();
  expect(await ink(page)).toBe(DARK);
  await expect(page.getByRole("button", { name: /지금: 어두운 화면/ })).toBeVisible();
});

test("going back to 'follow the phone' clears the saved choice and tracks the phone again", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await choose(page, "밝은 화면");
  expect(await ink(page)).toBe(LIGHT);
  await choose(page, "폰 설정 따르기");
  expect(await stored(page)).toBeNull();
  expect(await page.evaluate(() => document.documentElement.dataset.theme ?? null)).toBeNull();
  expect(await ink(page)).toBe(DARK);
  // 폰 설정이 바뀌면 바로 따라간다.
  await page.emulateMedia({ colorScheme: "light" });
  expect(await ink(page)).toBe(LIGHT);
  await page.reload();
  expect(await ink(page)).toBe(LIGHT);
  await expect(page.getByRole("button", { name: /지금: 폰 설정 따르기/ })).toBeVisible();
});

test("a saved choice wins over the phone setting until it is cleared", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await choose(page, "어두운 화면");
  await page.emulateMedia({ colorScheme: "light" });
  expect(await ink(page)).toBe(DARK);
});

test("the menu closes with Escape and with a tap outside, without changing the mode", async ({ page }) => {
  await page.goto("/dalian/food");
  const button = page.getByRole("button", { name: /화면 모드 고르기/ });
  await button.click();
  await expect(page.getByRole("radiogroup", { name: "화면 모드" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("radiogroup", { name: "화면 모드" })).toHaveCount(0);
  await button.click();
  await page.locator("h1").click();
  await expect(page.getByRole("radiogroup", { name: "화면 모드" })).toHaveCount(0);
  expect(await stored(page)).toBeNull();
});

test("menu choices are big enough to tap", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /화면 모드 고르기/ }).click();
  for (const radio of await page.getByRole("radio").all()) {
    expect((await radio.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test("a saved dark choice applies before first paint (no flash)", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("gaodelink:theme", "dark"));
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/", { waitUntil: "commit" });
  await page.waitForSelector("body");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
});
