import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

// 데이터 폴더에서 도시별 공개 장소 수를 직접 센다.
function publishedCounts(): Record<string, number> {
  const dataDir = path.join(process.cwd(), "data");
  const counts: Record<string, number> = {};
  for (const entry of fs.readdirSync(dataDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(dataDir, entry.name, "place.json");
    if (!fs.existsSync(file)) continue;
    const places = JSON.parse(fs.readFileSync(file, "utf8")) as Array<{ status?: string }>;
    counts[entry.name] = places.filter((place) => place.status === "published").length;
  }
  return counts;
}

const searchBox = (page: Page) => page.locator("main > section").getByRole("searchbox", { name: "전체 도시에서 검색" });
const resultCards = (page: Page) => page.locator("main article");
const resultCount = (page: Page) => page.getByText(/^전체 도시에서 \d+곳$/);

test.beforeEach(async ({ context, baseURL }) => {
  // 바깥 주소(고덕지도)로 나가는 요청은 막고 주소만 확인한다.
  await context.route((url) => url.origin !== baseURL, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Map destination</title>" })
  );
});

test("home shows the headline, three steps and every city with its real place count", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/한자 입력 없이\s*고덕지도 열기/);
  const steps = page.getByRole("list", { name: "쓰는 방법" }).getByRole("listitem");
  await expect(steps).toHaveCount(3);
  await expect(steps.nth(1)).toContainText("지도 열기");

  const counts = publishedCounts();
  const cityLinks = page.locator("#regions a");
  await expect(cityLinks).toHaveCount(Object.keys(counts).length);
  for (const [region, count] of Object.entries(counts)) {
    const card = page.locator(`#regions a[href="/${region}"]`);
    await expect(card).toHaveCount(1);
    await expect(card).toContainText(`장소 ${count}곳`);
    await expect(card.locator('[lang="zh-CN"]')).toBeVisible();
  }
});

test("a city card on home opens that city's page", async ({ page }) => {
  await page.goto("/");
  const card = page.locator('#regions a[href="/dalian"]');
  await expect(card).toContainText("大连");
  await expect(card).toContainText("대련");
  await card.click();
  await expect(page).toHaveURL(/\/dalian\/?$/);
});

test("the Hanzi city name is the biggest text on a city card", async ({ page }) => {
  await page.goto("/");
  const card = page.locator('#regions a[href="/shanghai"]');
  const sizes = await card.locator("span").evaluateAll((spans) =>
    spans
      .filter((span) => getComputedStyle(span).display !== "none")
      .map((span) => ({ zh: span.getAttribute("lang") === "zh-CN", size: parseFloat(getComputedStyle(span).fontSize) }))
  );
  const zh = sizes.find((entry) => entry.zh)!.size;
  expect(zh).toBeGreaterThanOrEqual(30);
  for (const entry of sizes.filter((item) => !item.zh)) expect(entry.size).toBeLessThan(zh);
});

test("desktop home shows city taglines and step explanations; phones hide them", async ({ page, isMobile }) => {
  await page.goto("/");
  const tagline = page.locator('#regions a[href="/shanghai"]').getByText("도심 랜드마크와 로컬 미식");
  const stepBody = page.getByText("폰은 앱으로, PC는 웹으로 열려요");
  if (isMobile) {
    await expect(tagline).toBeHidden();
    await expect(stepBody).toBeHidden();
  } else {
    await expect(tagline).toBeVisible();
    await expect(stepBody).toBeVisible();
  }
});

test("home keeps a link to the Amap guide", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: /사용법 보기/ }).click();
  await expect(page).toHaveURL(/\/guide\/?$/);
});

test("submitting the home search goes to the search page with results", async ({ page, isMobile }) => {
  await page.goto("/");
  // 폰은 본문 검색창, PC는 머리말 검색창
  const box = isMobile ? searchBox(page) : page.locator("header").getByRole("searchbox");
  await expect(box).toBeVisible();
  await box.fill("外滩");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=/);
  expect(new URL(page.url()).searchParams.get("q")).toBe("外滩");
  await expect(searchBox(page)).toHaveValue("外滩");
  await expect(resultCards(page).filter({ hasText: "와이탄" }).first()).toBeVisible();
});

test("the home search works without JavaScript", async ({ browser, baseURL, isMobile }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL, isMobile, viewport: isMobile ? { width: 412, height: 839 } : { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto("/");
  const box = isMobile ? searchBox(page) : page.locator("header").getByRole("searchbox");
  await box.fill("훠궈");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=/);
  expect(new URL(page.url()).searchParams.get("q")).toBe("훠궈");
  await context.close();
});

test("searching 外滩 finds the Bund and its name opens the place page", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("外滩"));
  const card = resultCards(page).filter({ hasText: "와이탄" }).first();
  await expect(card).toContainText("상하이 · 여행지");
  await expect(card.locator('[lang="zh-CN"]')).toHaveText("外滩");
  await card.getByRole("link").click();
  await expect(page).toHaveURL(/\/shanghai\/place\/shanghai-the-bund$/);
});

test("Korean and Hanzi queries find the same place first", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("와이탄"));
  await expect(resultCards(page).first().locator('[lang="zh-CN"]')).toHaveText("外滩");
  await page.goto("/search?q=" + encodeURIComponent("外滩"));
  await expect(resultCards(page).first()).toContainText("와이탄");
});

test("훠궈 finds hot pot places in several cities, each labelled with its city", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("훠궈"));
  await expect(resultCount(page)).toBeVisible();
  const total = Number((await resultCount(page).textContent())!.match(/\d+/)![0]);
  await expect(resultCards(page)).toHaveCount(total);
  expect(total).toBeGreaterThan(1);
  const contexts = await resultCards(page).evaluateAll((cards) =>
    cards.map((card) => card.querySelector("span")?.textContent ?? "")
  );
  for (const label of contexts) expect(label).toMatch(/^\S+ · \S+$/);
  const cities = new Set(contexts.map((label) => label.split(" · ")[0]));
  expect(cities.size).toBeGreaterThan(1);
  await expect(resultCards(page).filter({ hasText: "대련 · 맛집" }).first()).toBeVisible();
});

test("every result card has the same map button, and places with branches say so under the name", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("훠궈"));
  await expect(resultCards(page).first()).toBeVisible();
  const cards = resultCards(page);
  const count = await cards.count();
  for (let i = 0; i < count; i++) {
    const button = cards.nth(i).getByRole("button");
    await expect(button).toHaveText(/^지도 열기( \(지도에서 지점 선택\))?$/);
    const box = await button.boundingBox();
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  // 지점부터 고르는 곳은 이름 아래에 알리고, 버튼에는 화면 낭독기용 설명만 덧붙인다.
  const chain = cards.filter({ hasText: "海底捞" }).first();
  await expect(chain.getByText("지점 여러 곳", { exact: true })).toBeVisible();
  await expect(chain.getByRole("button", { name: "지도 열기 (지도에서 지점 선택)", exact: true })).toBeVisible();
});

test("typing on the search page updates results and the address without reloading", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("외탄없음"));
  await expect(page.getByText("검색 결과가 없어요")).toBeVisible();
  await page.evaluate(() => ((window as unknown as { __marker: boolean }).__marker = true));

  await searchBox(page).fill("헤이티");
  await expect(resultCards(page).first()).toContainText("喜茶");
  expect(new URL(page.url()).searchParams.get("q")).toBe("헤이티");
  // 새로 불러오지 않았다
  expect(await page.evaluate(() => (window as unknown as { __marker?: boolean }).__marker)).toBe(true);

  await searchBox(page).fill("");
  await expect(resultCards(page)).toHaveCount(0);
  await expect(page.getByText(/장소 이름을 한글이나 한자로 입력하세요/)).toBeVisible();
  expect(new URL(page.url()).pathname).toMatch(/^\/search\/?$/);
  expect(new URL(page.url()).search).toBe("");
});

test("pressing Enter on the search page keeps the results on screen", async ({ page }) => {
  await page.goto("/search");
  await searchBox(page).fill("外滩");
  await searchBox(page).press("Enter");
  await expect(resultCards(page).filter({ hasText: "와이탄" }).first()).toBeVisible();
  expect(new URL(page.url()).searchParams.get("q")).toBe("外滩");
});

test("an unknown query shows a friendly empty state", async ({ page }) => {
  await page.goto("/search?q=" + encodeURIComponent("zzzz없는장소"));
  await expect(page.getByText("검색 결과가 없어요")).toBeVisible();
  await expect(page.getByText(/다른 이름으로 찾아보세요/)).toBeVisible();
  await expect(resultCards(page)).toHaveCount(0);
  await expect(resultCount(page)).toHaveCount(0);
});

test("an empty search page shows a hint instead of results", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByText(/장소 이름을 한글이나 한자로 입력하세요/)).toBeVisible();
  await expect(searchBox(page)).toHaveValue("");
  await expect(resultCards(page)).toHaveCount(0);
});

test("a broad query renders at most 60 cards and says so", async ({ page }) => {
  // 거의 모든 장소 맥락에 들어 있는 글자
  await page.goto("/search?q=" + encodeURIComponent("·"));
  const total = Number((await resultCount(page).textContent())!.match(/\d+/)![0]);
  expect(total).toBeGreaterThan(60);
  await expect(resultCards(page)).toHaveCount(60);
  await expect(page.getByText(/앞쪽 60곳만 보여요/)).toBeVisible();
});

test("the search page is kept out of search engines and points to /search", async ({ page }) => {
  await page.goto("/search?q=x");
  await expect(page).toHaveTitle(/^검색/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /(^|, )follow/);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute("href");
  expect(new URL(canonical ?? "").pathname).toBe("/search");
});

test("the phone search page has a back link to home", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the back link is phone-only");
  await page.goto("/search?q=x");
  await page.getByRole("link", { name: "홈", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("the desktop header search works from any page", async ({ page, isMobile }) => {
  test.skip(isMobile, "the header search box is desktop-only");
  await page.goto("/dalian/place/heytea");
  const box = page.locator("header").getByRole("searchbox");
  await box.fill("와이탄");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(resultCards(page).first()).toContainText("外滩");
  await expect(resultCards(page).first().getByRole("button", { name: "지도 열기", exact: true })).toBeVisible();
});

test("on an Android phone a result's map button opens Amap straight from the list", async ({ page, isMobile }) => {
  test.skip(!isMobile, "desktop map behaviour is covered elsewhere");
  await page.goto("/search?q=" + encodeURIComponent("外滩"));
  const card = resultCards(page).filter({ hasText: "와이탄" }).first();
  await card.getByRole("button", { name: "지도 열기", exact: true }).click();
  // 앱이 없으니 설치 안내로 넘어가고 한자 이름을 넘긴다.
  await expect(page).toHaveURL(/\/amap-app\?zh=/, { timeout: 8000 });
  expect(new URL(page.url()).searchParams.get("zh")).toBe("外滩");
});

test("home follows dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  const bg = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--bg").trim());
  expect(bg.toLowerCase()).toBe("#17130f");
  const cardBg = await page.locator('#regions a[href="/shanghai"]').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(cardBg).toBe("rgb(34, 28, 23)");
  const ink = await page.locator("h1").evaluate((el) => getComputedStyle(el).color);
  expect(ink).toBe("rgb(243, 236, 226)");
});
