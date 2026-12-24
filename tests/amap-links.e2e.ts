import { expect, test } from "@playwright/test";

function expectSearchUrl(value: string, keyword: string, city: string) {
  const url = new URL(value);
  expect(url.origin).toBe("https://uri.amap.com");
  expect(url.pathname).toBe("/search");
  expect(url.searchParams.get("keyword")).toBe(keyword);
  expect(url.searchParams.get("city")).toBe(city);
  expect(url.searchParams.has("poiid")).toBe(false);
  return url.searchParams;
}

test.beforeEach(async ({ context, baseURL }) => {
  // Stop external requests at the browser boundary while keeping the outgoing URL.
  await context.route((url) => url.origin !== baseURL, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Map destination</title>" })
  );
});

const details = [
  { path: "/place/sh-0001", label: "지도 열기", keyword: "外滩", city: "310000" },
  { path: "/dalian/place/heytea", label: "지도 열기 (지도에서 지점 선택)", keyword: "喜茶", city: "210200" },
];

for (const { path, label, keyword, city } of details) {
  test(`${path} offers the phone QR first and opens an official search link on desktop`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Android phones open the app instead; see the next test");
    await page.goto(path);
    const aside = page.getByRole("complementary", { name: "폰으로 열기" });
    const qr = aside.getByRole("img", { name: "폰으로 열기 QR 코드" });
    const phoneParams = expectSearchUrl((await qr.getAttribute("data-qr-url")) ?? "", keyword, city);
    expect(phoneParams.get("callnative")).toBe("1");

    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      aside.getByRole("button", { name: "이 PC에서 웹으로 열기", exact: true }).click(),
    ]);
    await popup.waitForLoadState("domcontentloaded");

    const params = expectSearchUrl(popup.url(), keyword, city);
    expect(params.get("callnative")).toBe("0");
  });

  test(`${path} on an Android phone without the app lands on the install help with the name to copy`, async ({ page, isMobile }) => {
    test.skip(!isMobile, "desktop opens the web link");
    await page.goto(path);
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page).toHaveURL(/\/amap-app\?zh=/, { timeout: 8000 });
    expect(new URL(page.url()).searchParams.get("zh")).toBe(keyword);
    await expect(page.getByRole("heading", { name: "고덕지도가 열리지 않았어요" })).toBeVisible();
    await expect(page.getByText(keyword, { exact: true })).toBeVisible();
  });
}

test("the share page opens an official search link when clicked", async ({ page }) => {
  await page.goto("/go/sh-0001");
  const button = page.getByRole("link", { name: "지도 열기", exact: true });
  const [navigation] = await Promise.all([
    page.waitForRequest((request) => request.isNavigationRequest()),
    button.click(),
  ]);

  expectSearchUrl(navigation.url(), "外滩", "310000");
});

const copyCases = [
  { path: "/place/sh-0001", label: "링크 복사", keyword: "外滩", city: "310000" },
  { path: "/dalian/place/heytea", label: "링크 복사", keyword: "喜茶", city: "210200" },
  { path: "/go/sh-0001", label: "링크 복사", keyword: "外滩", city: "310000" },
];

for (const { path, label, keyword, city } of copyCases) {
  test(`${path} copies an official web search link`, async ({ context, page }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto(path);
    await page.getByRole("button", { name: label, exact: true }).click();
    await expect(page.getByRole("button", { name: "복사됨", exact: true })).toBeVisible();

    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const params = expectSearchUrl(copied, keyword, city);
    expect(params.get("callnative")).toBe("0");
  });
}
