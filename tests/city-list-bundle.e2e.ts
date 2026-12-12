import fs from "node:fs";
import path from "node:path";
import { expect, test, type Page } from "@playwright/test";

// 기대값은 데이터 파일에서 바로 읽는다. 장소가 늘어도 테스트를 고칠 필요가 없게.
type RawPlace = { slug: string; category: string; status: string; name_ko: string; name_zh: string };

function publishedPlaces(region: string): RawPlace[] {
  const dir = path.join(process.cwd(), "data", region);
  const file = ["places.json", "place.json"].map((name) => path.join(dir, name)).find((p) => fs.existsSync(p));
  if (!file) return [];
  const list = JSON.parse(fs.readFileSync(file, "utf8")) as RawPlace[];
  return list.filter((place) => place.status === "published");
}

function countOf(region: string, category: string) {
  return publishedPlaces(region).filter((place) => place.category === category).length;
}

const BUNDLE_URL = "/dalian/bundle/dalian-dinner-5";
const BUNDLE_SLUGS = ["xi-ding", "sanqing-hotpot", "mingji-kaoyu", "dadi-chunbing", "waipojia"];
const dalianBySlug = new Map(publishedPlaces("dalian").map((place) => [place.slug, place]));

test.beforeEach(async ({ context, baseURL }) => {
  // 바깥 요청은 막고 나가는 주소만 본다.
  await context.route((url) => url.origin !== baseURL, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Map destination</title>" })
  );
});

function categoryNav(page: Page) {
  return page.getByRole("navigation", { name: "분류" });
}

// ── 도시 화면 ─────────────────────────────────────────

test("city page shows the Hanzi name, the total and the three category cards with counts", async ({ page }) => {
  await page.goto("/dalian");
  await expect(page.getByRole("heading", { level: 1, name: "대련" })).toBeVisible();
  const hanzi = page.locator('main span[lang="zh-CN"]', { hasText: "大连" });
  await expect(hanzi).toBeVisible();
  await expect(page.getByText(`장소 ${publishedPlaces("dalian").length}곳`)).toBeVisible();

  const nav = categoryNav(page);
  for (const [category, label] of [
    ["travel", "여행지"],
    ["food", "맛집"],
    ["mart", "마트"],
  ]) {
    const link = nav.getByRole("link", { name: new RegExp(`^${label} ${countOf("dalian", category)}곳`) });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", `/dalian/${category}`);
  }
  await expect(nav.getByRole("link")).toHaveCount(3);
});

test("city category cards preview the first place names, and mart shows its blurb", async ({ page }) => {
  await page.goto("/dalian");
  const travelNames = publishedPlaces("dalian")
    .filter((place) => place.category === "travel")
    .slice(0, 3)
    .map((place) => place.name_ko)
    .join(", ");
  await expect(categoryNav(page).getByRole("link", { name: /^여행지/ })).toContainText(travelNames);
  await expect(categoryNav(page).getByRole("link", { name: /^마트/ })).toContainText("장 보기와 기념품");
});

test("the Hanzi city name is larger than the Korean heading", async ({ page }) => {
  await page.goto("/dalian");
  const size = (locator: ReturnType<Page["locator"]>) =>
    locator.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const zh = await size(page.locator('main span[lang="zh-CN"]', { hasText: "大连" }));
  const ko = await size(page.getByRole("heading", { level: 1, name: "대련" }));
  expect(zh).toBeGreaterThan(ko * 2);
});

test("a category card opens that list", async ({ page }) => {
  await page.goto("/dalian");
  await categoryNav(page).getByRole("link", { name: /^맛집/ }).click();
  await expect(page).toHaveURL(/\/dalian\/food$/);
  await expect(page.getByRole("heading", { level: 1, name: "대련 맛집" })).toBeVisible();
});

test("category cards are at least 44px tall", async ({ page }) => {
  await page.goto("/qingdao");
  for (const link of await categoryNav(page).getByRole("link").all()) {
    const box = await link.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("/shanghai renders the city page instead of redirecting", async ({ page }) => {
  const response = await page.goto("/shanghai");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/shanghai\/?$/);
  await expect(page.getByRole("heading", { level: 1, name: "상하이" })).toBeVisible();
  await expect(page.locator('main span[lang="zh-CN"]', { hasText: "上海" })).toBeVisible();
  await expect(categoryNav(page).getByRole("link", { name: new RegExp(`^여행지 ${countOf("shanghai", "travel")}곳`) })).toHaveAttribute(
    "href",
    "/shanghai/travel"
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/shanghai$/);
});

test("on a phone the city back link goes to the city picker", async ({ page, isMobile }) => {
  test.skip(!isMobile, "PC shows the logo bar instead");
  await page.goto("/dalian");
  await page.getByRole("link", { name: "도시 고르기" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("dalian shows its bundle card, and it opens the bundle page", async ({ page }) => {
  await page.goto("/dalian");
  await expect(page.getByRole("heading", { name: "묶어서 보기" })).toBeVisible();
  const card = page.getByRole("link", { name: /묶음\s*대련 저녁 5곳\s*맛집 5/ });
  await expect(card).toHaveAttribute("href", BUNDLE_URL);
  // 진한 카드 위 밝은 글자 (--ink 바탕, --card 글자)
  expect(await card.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(31, 26, 23)");
  expect(await card.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 250, 243)");
  await card.click();
  await expect(page).toHaveURL(new RegExp(`${BUNDLE_URL}$`));
  await expect(page.getByRole("heading", { level: 1, name: "대련 저녁 5곳" })).toBeVisible();
});

for (const region of ["shanghai", "qingdao", "beijing"]) {
  test(`${region} has no bundle section`, async ({ page }) => {
    await page.goto(`/${region}`);
    await expect(categoryNav(page).getByRole("link").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "묶어서 보기" })).toHaveCount(0);
    await expect(page.locator('a[href*="/bundle/"]')).toHaveCount(0);
  });
}

// ── 장소 목록 ─────────────────────────────────────────

test("list tabs show counts and mark the active tab", async ({ page }) => {
  await page.goto("/dalian/food");
  await expect(page.getByRole("heading", { level: 1, name: "대련 맛집" })).toBeVisible();
  await expect(page.locator('main span[lang="zh-CN"]', { hasText: "大连" }).first()).toBeVisible();

  const nav = categoryNav(page);
  await expect(nav.getByRole("link")).toHaveCount(3);
  const active = nav.getByRole("link", { name: `맛집 ${countOf("dalian", "food")}`, exact: true });
  await expect(active).toHaveAttribute("aria-current", "page");
  const travel = nav.getByRole("link", { name: `여행지 ${countOf("dalian", "travel")}`, exact: true });
  await expect(travel).not.toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: `마트 ${countOf("dalian", "mart")}`, exact: true })).toBeVisible();
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);

  // 진한 알약: 배경이 글자색(--ink)
  const ink = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim());
  const bg = await active.evaluate((el) => getComputedStyle(el).backgroundColor);
  const inkRgb = await page.evaluate((color) => {
    const probe = document.createElement("div");
    probe.style.color = color;
    document.body.appendChild(probe);
    const value = getComputedStyle(probe).color;
    probe.remove();
    return value;
  }, ink);
  expect(bg).toBe(inkRgb);
  expect(await active.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(255, 250, 243)");
});

test("switching tabs loads the other category and moves the active mark", async ({ page }) => {
  await page.goto("/dalian/food");
  await categoryNav(page).getByRole("link", { name: /^여행지/ }).click();
  await expect(page).toHaveURL(/\/dalian\/travel$/);
  await expect(page.getByRole("heading", { level: 1, name: "대련 여행지" })).toBeVisible();
  await expect(categoryNav(page).getByRole("link", { name: /^여행지/ })).toHaveAttribute("aria-current", "page");
  await expect(page.locator("main article")).toHaveCount(countOf("dalian", "travel"));
});

test("list tabs are 44px tall and the list has no separate search box", async ({ page }) => {
  await page.goto("/qingdao/travel");
  for (const tab of await categoryNav(page).getByRole("link").all()) {
    expect((await tab.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
  await expect(page.locator("main section input")).toHaveCount(0);
});

test("list shows every place as a card linking to its place page", async ({ page }) => {
  await page.goto("/dalian/food");
  const cards = page.locator("main article");
  await expect(cards).toHaveCount(countOf("dalian", "food"));
  const first = cards.filter({ hasText: "시딩" });
  await expect(first.getByRole("link")).toHaveAttribute("href", "/dalian/place/xi-ding");
  await expect(first.getByRole("button", { name: /지도/ })).toBeVisible();
  await expect(first.getByRole("button", { name: "시딩 내 리스트에 담기" })).toBeVisible();
  await first.getByRole("link").click();
  await expect(page).toHaveURL(/\/dalian\/place\/xi-ding$/);
});

test("list cards use three columns on PC and one on a phone", async ({ page, isMobile }) => {
  await page.goto("/dalian/food");
  const cards = page.locator("main article");
  const tops = await Promise.all([0, 1, 2].map(async (i) => (await cards.nth(i).boundingBox())!.y));
  if (isMobile) {
    expect(tops[1]).toBeGreaterThan(tops[0]);
    expect(tops[2]).toBeGreaterThan(tops[1]);
  } else {
    expect(Math.abs(tops[1] - tops[0])).toBeLessThan(2);
    expect(Math.abs(tops[2] - tops[0])).toBeLessThan(2);
  }
});

test("the PC QR footer note shows only on PC", async ({ page, isMobile }) => {
  await page.goto("/dalian/food");
  const note = page.getByText("PC에서 \"지도 열기\"를 누르면 폰으로 넘기는 QR이 떠요.");
  if (isMobile) await expect(note).toBeHidden();
  else await expect(note).toBeVisible();
});

test("on a phone the list back link returns to the city", async ({ page, isMobile }) => {
  test.skip(!isMobile, "PC shows the logo bar instead");
  await page.goto("/dalian/food");
  await page.getByRole("link", { name: "대련", exact: true }).click();
  await expect(page).toHaveURL(/\/dalian$/);
});

test("list page in dark mode uses the dark card and ink colors", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dalian/food");
  const card = page.locator("main article").first();
  expect(await card.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(34, 28, 23)");
  const heading = page.getByRole("heading", { level: 1, name: "대련 맛집" });
  expect(await heading.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(243, 236, 226)");
  const active = categoryNav(page).locator('[aria-current="page"]');
  expect(await active.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(243, 236, 226)");
  expect(await active.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(34, 28, 23)");
});

// ── 묶음 페이지 ───────────────────────────────────────

test("bundle page lists five numbered places in order with map buttons", async ({ page }) => {
  await page.goto(BUNDLE_URL);
  await expect(page.getByText("묶음 · 대련 맛집")).toBeVisible();
  await expect(page.getByText("인스타 카드뉴스에서 본 그 목록이에요")).toBeVisible();

  const rows = page.getByRole("list", { name: /대련 저녁 5곳/ }).getByRole("listitem");
  await expect(rows).toHaveCount(5);
  for (const [index, slug] of BUNDLE_SLUGS.entries()) {
    const place = dalianBySlug.get(slug)!;
    const row = rows.nth(index);
    await expect(row).toContainText(String(index + 1).padStart(2, "0"));
    await expect(row.locator('[lang="zh-CN"]')).toHaveText(place.name_zh);
    const link = row.getByRole("link");
    await expect(link).toContainText(place.name_ko);
    await expect(link).toHaveAttribute("href", `/dalian/place/${slug}`);
    const button = row.getByRole("button", { name: /지도/ });
    await expect(button).toBeVisible();
    expect((await button.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

test("bundle row name opens the place page", async ({ page }) => {
  await page.goto(BUNDLE_URL);
  await page.getByRole("link", { name: /三清火锅/ }).click();
  await expect(page).toHaveURL(/\/dalian\/place\/sanqing-hotpot$/);
});

test("on a phone a bundle map button leaves through the map flow", async ({ page, isMobile }) => {
  test.skip(!isMobile, "PC map buttons open a QR dialog (owned by AmapOpenButton)");
  await page.goto(BUNDLE_URL);
  const row = page.getByRole("listitem").filter({ hasText: "와이포지아" });
  await row.getByRole("button", { name: /지도/ }).click();
  await expect(page).toHaveURL(/\/amap-app\?zh=/, { timeout: 8000 });
  expect(new URL(page.url()).searchParams.get("zh")).toContain("外婆家");
});

test("bundle back link goes to the city on a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "PC shows the logo bar instead");
  await page.goto(BUNDLE_URL);
  await page.getByRole("link", { name: "대련", exact: true }).click();
  await expect(page).toHaveURL(/\/dalian$/);
});

test("save-all adds all five places and then shows the done state", async ({ page }) => {
  await page.goto(BUNDLE_URL);
  const saveAll = page.getByRole("button", { name: "5곳 모두 내 리스트에 담기" });
  await expect(saveAll).toBeEnabled();
  await saveAll.click();

  const done = page.getByRole("button", { name: "모두 담았어요" });
  await expect(done).toBeDisabled();
  await expect(page.getByRole("link", { name: /내 리스트\s*5/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "모두 담았어요" })).toBeDisabled();

  await page.goto("/list");
  await expect(page.getByRole("heading", { name: /내 리스트\s*5곳/ })).toBeVisible();
  for (const slug of BUNDLE_SLUGS) {
    await expect(page.getByRole("link", { name: new RegExp(dalianBySlug.get(slug)!.name_zh) }).first()).toBeVisible();
  }
});

test("save-all keeps places saved earlier and does not double them", async ({ page }) => {
  await page.goto("/dalian/place/xi-ding");
  await page.getByRole("button", { name: "시딩 내 리스트에 담기" }).click();
  await page.goto("/qingdao/travel");
  await page.locator("main article").first().getByRole("button", { name: /내 리스트에 담기/ }).click();
  await expect(page.getByRole("link", { name: /내 리스트\s*2/ })).toBeVisible();

  await page.goto(BUNDLE_URL);
  await page.getByRole("button", { name: "5곳 모두 내 리스트에 담기" }).click();
  await expect(page.getByRole("link", { name: /내 리스트\s*6/ })).toBeVisible();
});

test("the save-all button is full width on a phone", async ({ page, isMobile }) => {
  test.skip(!isMobile, "PC keeps it next to the QR button");
  await page.goto(BUNDLE_URL);
  const button = page.getByRole("button", { name: "5곳 모두 내 리스트에 담기" });
  const box = (await button.boundingBox())!;
  const list = (await page.getByRole("list", { name: /대련 저녁 5곳/ }).boundingBox())!;
  expect(Math.abs(box.width - list.width)).toBeLessThan(2);
  expect(box.height).toBeGreaterThanOrEqual(44);
});

test("PC bundle page offers a phone QR for this page", async ({ page, isMobile }) => {
  const qrButton = page.getByRole("button", { name: "폰으로 보내기 (QR)" });
  await page.goto(BUNDLE_URL);
  if (isMobile) {
    await expect(qrButton).toBeHidden();
    return;
  }
  await qrButton.click();
  const dialog = page.getByRole("dialog", { name: "폰으로 보내기" });
  await expect(dialog).toBeVisible();
  const qr = dialog.getByRole("img", { name: /QR/ });
  await expect(qr).toHaveAttribute("data-qr-url", page.url());
  await expect(qr.locator("svg")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("an unknown bundle id is a 404", async ({ page }) => {
  const response = await page.goto("/dalian/bundle/no-such-bundle");
  expect(response?.status()).toBe(404);
});

test("bundle page has its own title and canonical", async ({ page }) => {
  await page.goto(BUNDLE_URL);
  await expect(page).toHaveTitle(/대련 저녁 5곳/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${BUNDLE_URL}$`));
});

test("sitemap lists the bundle page and /shanghai", async ({ request }) => {
  const body = await (await request.get("/sitemap.xml")).text();
  expect(body).toMatch(/<loc>[^<]*\/dalian\/bundle\/dalian-dinner-5<\/loc>/);
  expect(body).toMatch(/<loc>[^<]*\/shanghai<\/loc>/);
});
