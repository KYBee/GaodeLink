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
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    card.getByRole("button", { name: "지도 열기", exact: true }).click(),
  ]);
  await popup.waitForLoadState("domcontentloaded");
  const url = new URL(popup.url());
  expect(url.origin).toBe("https://uri.amap.com");
  expect(url.searchParams.get("keyword")).toBe("喜鼎");
  expect(url.searchParams.get("city")).toBe("210200");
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
