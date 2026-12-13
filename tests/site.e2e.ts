import { expect, test } from "@playwright/test";

test("every place URL points search engines at one canonical address", async ({ page }) => {
  for (const path of ["/place/sh-0001", "/place/shanghai-the-bund", "/shanghai/place/shanghai-the-bund"]) {
    await page.goto(path);
    const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
    expect(new URL(canonical ?? "").pathname).toBe("/shanghai/place/shanghai-the-bund");
    await expect(page).toHaveTitle(/와이탄.*外滩.*고덕링크/);
  }
});

test("home search finds a place in any city and opens its detail page", async ({ page, isMobile }) => {
  await page.goto("/");
  // 폰은 본문 검색창, PC는 머리말 검색창. 제출하면 검색 화면으로 간다.
  const box = (isMobile ? page.locator("main > section") : page.locator("header")).getByPlaceholder(/전체 도시에서 검색/);
  await box.fill("外滩");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=/);
  await page.locator("main article").getByRole("link", { name: /와이탄/ }).first().click();
  await expect(page).toHaveURL(/\/shanghai\/place\/shanghai-the-bund$/);
  // 폰은 아래 고정 버튼, PC는 오른쪽 '폰으로 열기' 칸의 웹 버튼이 주 동작이다.
  const main = isMobile
    ? page.getByRole("button", { name: "지도 열기", exact: true })
    : page.getByRole("button", { name: "이 PC에서 웹으로 열기", exact: true });
  await expect(main).toBeVisible();
});

test("the sitemap lists canonical place pages and leaves out share redirects", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/shanghai/place/shanghai-the-bund</loc>");
  expect(xml).not.toContain("/go/");
});

test("a restaurant with a Dianping link shows a button that opens it", async ({ page }) => {
  await page.goto("/shanghai/place/shanghai-ye-shanghai");
  const link = page.getByRole("link", { name: "디엔핑에서 보기" });
  await expect(link).toHaveAttribute("href", "https://www.dianping.com/shop/k135H9w7fdjirj0Y");
  await expect(link).toHaveAttribute("target", "_blank");
  // 아직 안 찾아본 가게에는 아무것도 띄우지 않는다.
  await page.goto("/shanghai/place/shanghai-the-bund");
  await expect(page.getByText(/디엔핑/)).toHaveCount(0);
});
