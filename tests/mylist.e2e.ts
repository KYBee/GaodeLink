import { expect, test } from "@playwright/test";

test("a place saved from the list shows up in my list and survives a reload", async ({ page }) => {
  await page.goto("/dalian/food");
  await page.getByRole("button", { name: "시딩 내 리스트에 담기" }).click();
  await expect(page.getByRole("button", { name: "시딩 내 리스트에서 빼기" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /내 리스트\s*1/ })).toBeVisible();

  await page.goto("/list");
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /喜鼎.*시딩/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("link", { name: /喜鼎.*시딩/ })).toBeVisible();
});

test("the map opens straight from a list card without visiting the detail page", async ({ page, context, baseURL, isMobile }) => {
  test.skip(isMobile, "Android phones hand off to the app; covered in amap-links");
  // Stop the external request at the browser boundary while keeping the outgoing URL.
  await context.route((url) => url.origin !== baseURL, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Map destination</title>" })
  );
  await page.goto("/dalian/food");
  const card = page.locator("article").filter({ hasText: "시딩" });
  await card.getByRole("button", { name: "지도에서 지점 선택", exact: true }).click();
  // PC에서는 폰으로 넘기는 QR 창이 먼저 뜬다.
  const dialog = page.getByRole("dialog", { name: "폰으로 열기" });
  await expect(dialog).toBeVisible();
  const phoneUrl = new URL((await dialog.getByRole("img", { name: "폰으로 열기 QR 코드" }).getAttribute("data-qr-url")) ?? "");
  expect(phoneUrl.origin + phoneUrl.pathname).toBe("https://uri.amap.com/search");
  expect(phoneUrl.searchParams.get("callnative")).toBe("1");
  expect(phoneUrl.searchParams.get("keyword")).toBe("喜鼎海胆水饺");
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    dialog.getByRole("button", { name: "이 PC에서 웹으로 열기", exact: true }).click(),
  ]);
  await popup.waitForLoadState("domcontentloaded");
  const url = new URL(popup.url());
  expect(url.origin).toBe("https://uri.amap.com");
  expect(url.searchParams.get("keyword")).toBe("喜鼎海胆水饺");
  expect(url.searchParams.get("city")).toBe("210200");
  expect(url.searchParams.get("callnative")).toBe("0");
  await expect(page).toHaveURL(/\/dalian\/food$/);
});

test("removing a place empties my list", async ({ page }) => {
  await page.goto("/dalian/place/xi-ding");
  await page.getByRole("button", { name: "시딩 내 리스트에 담기" }).click();
  await page.goto("/list");
  await page.getByRole("button", { name: "시딩 내 리스트에서 빼기" }).click();
  await expect(page.getByText("아직 담은 장소가 없어요")).toBeVisible();
});

test("a shared link shows the sender's places and lets the receiver keep them", async ({ page }) => {
  await page.goto("/list?p=dalian/xi-ding,shanghai/shanghai-the-bund,nowhere/nothing");
  await expect(page.getByRole("heading", { name: /공유받은 리스트\s*2곳/ })).toBeVisible();
  await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
  await expect(page.getByRole("button", { name: "모두 담았어요" })).toBeDisabled();

  await page.getByRole("button", { name: "내 리스트 보기" }).click();
  await expect(page.getByRole("heading", { name: /내 리스트\s*2곳/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /外滩/ })).toBeVisible();
});

test("on a phone the open-map button stays pinned to the bottom of the place page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "pinned bar is a phone-only layout");
  await page.goto("/shanghai/place/shanghai-the-bund");
  const button = page.getByRole("button", { name: "지도 열기", exact: true });
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport && box.y + box.height > viewport.height - 120).toBeTruthy();
  await page.mouse.wheel(0, 2000);
  await expect(button).toBeInViewport();
});

test("the guide explains which Amap button to press, with the Chinese label next to its meaning", async ({ page, request }) => {
  await page.goto("/guide");
  await expect(page.getByRole("heading", { level: 1, name: /고덕지도 사용법/ })).toBeVisible();
  const row = page.getByRole("row", { name: /^路线/ });
  await expect(row).toContainText("길찾기");
  const sources = await page.locator("article img").evaluateAll((els) => els.map((el) => el.getAttribute("src") ?? ""));
  expect(sources.length).toBe(5);
  for (const src of sources) {
    expect((await request.get(src)).ok(), src).toBeTruthy();
  }
});

test("the show screen puts the Chinese name up large on a white card, whatever the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dalian/place/heytea");
  await page.getByRole("link", { name: "보여주기" }).click();
  await expect(page).toHaveURL(/\/show\?zh=/);
  const name = page.getByText("喜茶", { exact: true });
  await expect(name).toBeVisible();
  expect(await page.locator("main").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
});

test("night mode follows the phone setting and the header button overrides and remembers it", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dalian/food");
  const ink = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim());
  expect(await ink()).toBe("#f3ece2");
  await page.getByRole("button", { name: "밝은 화면으로 바꾸기" }).click();
  expect(await ink()).toBe("#1f1a17");
  await page.reload();
  expect(await ink()).toBe("#1f1a17");
  await expect(page.getByRole("button", { name: "야간 모드로 바꾸기" })).toBeVisible();
});

test("a blog post lets the reader open the place on the map without leaving the article", async ({ page }) => {
  await page.goto("/blog");
  await page.getByRole("link", { name: /시딩 성게만두/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: /대련 첫날 저녁/ })).toBeVisible();
  const card = page.locator("article article").filter({ hasText: "시딩" });
  await expect(card.getByRole("button", { name: "지도에서 지점 선택", exact: true })).toBeVisible();
  await card.getByRole("button", { name: "시딩 내 리스트에 담기" }).click();
  await expect(page.getByRole("link", { name: /내 리스트\s*1/ })).toBeVisible();
  const broken = await page.locator("article img").evaluateAll((imgs) =>
    Promise.all(imgs.map((img) => fetch((img as HTMLImageElement).src).then((r) => (r.ok ? "" : (img as HTMLImageElement).src))))
  );
  expect(broken.filter(Boolean)).toEqual([]);
});
