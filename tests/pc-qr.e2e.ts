import { expect, test, type Page, type TestInfo } from "@playwright/test";

// PC에서 지도를 열 때 폰으로 넘기는 QR 흐름.

function searchParams(value: string | null) {
  const url = new URL(value ?? "");
  expect(url.origin).toBe("https://uri.amap.com");
  expect(url.pathname).toBe("/search");
  expect(url.searchParams.has("poiid")).toBe(false);
  return url.searchParams;
}

/** 폰으로 보내기 QR은 공유 주소라, 로그인 없는 공유를 켜기 전에는 로그인한 사람만 연다. */
const signIn = (page: Page) =>
  page.evaluate(() => {
    window.localStorage.setItem("gaodelink:account:v1", '{"owner":"tester","provider":"kakao","version":0,"base":null}');
    window.dispatchEvent(new Event("gaodelink:account"));
  });

/** 로그인을 끈 빌드는 로그인 없는 공유를 켠 채로 만든다(playwright.config.ts). */
const shareNeedsNoLogin = (testInfo: TestInfo) => testInfo.project.name.startsWith("login-off");

const asideOf = (page: Page) => page.getByRole("complementary", { name: "폰으로 열기" });

test.beforeEach(async ({ context, baseURL }) => {
  // 바깥 주소는 브라우저 경계에서 막고, 나가는 주소만 확인한다.
  await context.route((url) => url.origin !== baseURL, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Map destination</title>" })
  );
});

test.describe("desktop", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(isMobile, "PC 화면 전용");
  });

  test("the place page shows a phone QR with the official mobile search link", async ({ page }) => {
    await page.goto("/shanghai/place/shanghai-the-bund");
    const aside = asideOf(page);
    await expect(aside).toBeVisible();
    await expect(aside.getByRole("heading", { name: "폰으로 열기" })).toBeVisible();
    const qr = aside.getByRole("img", { name: "폰으로 열기 QR 코드" });
    await expect(qr).toBeVisible();
    // 빌드할 때 그려 둔 QR이 들어 있다.
    await expect(qr.locator("svg")).toHaveCount(1);
    const params = searchParams(await qr.getAttribute("data-qr-url"));
    expect(params.get("keyword")).toBe("外滩");
    expect(params.get("city")).toBe("310000");
    expect(params.get("callnative")).toBe("1");
    await expect(aside).toContainText("폰 카메라로 찍으면 고덕지도에서");
    await expect(aside).toContainText("와이탄(번드)가 열려요.");
    await expect(aside).toContainText("PC 웹은 로그인 창이 뜰 수 있어서 폰을 권해요");
  });

  test("the QR is already in the static HTML, before any script runs", async ({ request }) => {
    const html = await (await request.get("/dalian/place/heytea")).text();
    expect(html).toContain('aria-label="폰으로 열기 QR 코드"');
    expect(html).toMatch(/data-qr-url="https:\/\/uri\.amap\.com\/search\?[^"]*callnative=1/);
    expect(html).toContain("<svg");
  });

  test("a chain place says the phone opens a list of branches", async ({ page }) => {
    await page.goto("/dalian/place/heytea");
    const aside = asideOf(page);
    await expect(aside).toContainText("헤이티 지점 목록이 열려요.");
    const params = searchParams(await aside.getByRole("img", { name: "폰으로 열기 QR 코드" }).getAttribute("data-qr-url"));
    expect(params.get("keyword")).toBe("喜茶");
    expect(params.get("city")).toBe("210200");
  });

  test("the web button in the aside opens AMap web directly, without another QR", async ({ page }) => {
    await page.goto("/dalian/place/xi-ding");
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      asideOf(page).getByRole("button", { name: "이 PC에서 웹으로 열기", exact: true }).click(),
    ]);
    const params = searchParams(popup.url());
    expect(params.get("keyword")).toBe("喜鼎 星海湾壹号店");
    expect(params.get("city")).toBe("210200");
    expect(params.get("callnative")).toBe("0");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("the place page has a breadcrumb to the city and the category, and the after-map hints", async ({ page }) => {
    await page.goto("/dalian/place/heytea");
    const crumbs = page.getByRole("navigation", { name: "위치" });
    await expect(crumbs.getByRole("link", { name: "대련" })).toHaveAttribute("href", "/dalian");
    await expect(crumbs.getByRole("link", { name: "맛집" })).toHaveAttribute("href", "/dalian/food");
    await expect(page.getByRole("heading", { level: 1, name: "헤이티" })).toBeVisible();
    for (const name of ["중국어명 복사", "보여주기", "헤이티 내 리스트에 담기", "링크 복사"]) {
      const box = await page.getByRole(name === "보여주기" ? "link" : "button", { name, exact: true }).boundingBox();
      expect(box?.height, name).toBeGreaterThanOrEqual(47);
    }
    await expect(page.getByRole("heading", { name: "지도를 연 다음" })).toBeVisible();
    await expect(page.getByText("路线", { exact: true })).toBeVisible();
    await expect(page.getByText("打车", { exact: true })).toBeVisible();
  });

  test("the aside sits to the right of the place name on a wide screen", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 820 });
    await page.goto("/dalian/place/heytea");
    const name = await page.getByRole("heading", { level: 1, name: "헤이티" }).boundingBox();
    const aside = await asideOf(page).boundingBox();
    expect(name && aside && aside.x > name.x + name.width).toBeTruthy();
    expect(aside && aside.width <= 380).toBeTruthy();
  });

  test("in dark mode the aside uses the card color", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/dalian/place/heytea");
    const aside = asideOf(page);
    await expect(aside).toBeVisible();
    // 다크 --card: #221c17
    expect(await aside.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(34, 28, 23)");
    // QR은 어떤 테마에서도 흰 바탕이어야 찍힌다.
    expect(
      await aside.getByRole("img", { name: "폰으로 열기 QR 코드" }).evaluate((el) => getComputedStyle(el).backgroundColor)
    ).toBe("rgb(255, 255, 255)");
  });

  test("'지도 열기' on a list page shows a phone QR dialog first", async ({ page }) => {
    await page.goto("/shanghai/travel");
    const card = page.locator("article").filter({ hasText: "와이탄" }).first();
    await card.getByRole("button", { name: "지도 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "폰으로 열기" });
    await expect(dialog).toBeVisible();
    const params = searchParams(await dialog.getByRole("img", { name: "폰으로 열기 QR 코드" }).getAttribute("data-qr-url"));
    expect(params.get("keyword")).toBe("外滩");
    expect(params.get("city")).toBe("310000");
    expect(params.get("callnative")).toBe("1");
    await expect(dialog).toContainText("PC 웹은 로그인 창이 뜰 수 있어서 폰을 권해요");
    // QR 그림이 그려질 때까지 기다린다.
    await expect(dialog.locator("svg")).toHaveCount(1);
  });

  test("Esc closes the dialog without opening a map", async ({ page, context }) => {
    await page.goto("/dalian/food");
    const card = page.locator("article").filter({ hasText: "시딩" });
    await card.getByRole("button", { name: "지도 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "폰으로 열기" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(context.pages()).toHaveLength(1);
    await expect(page).toHaveURL(/\/dalian\/food$/);
  });

  test("the close button closes the dialog too", async ({ page }) => {
    await page.goto("/dalian/food");
    await page.locator("article").filter({ hasText: "시딩" }).getByRole("button", { name: "지도 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "폰으로 열기" });
    await dialog.getByRole("button", { name: "닫기" }).click();
    await expect(dialog).toBeHidden();
  });

  test("the web button inside the dialog opens AMap web and closes the dialog", async ({ page }) => {
    await page.goto("/dalian/food");
    await page.locator("article").filter({ hasText: "시딩" }).getByRole("button", { name: "지도 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "폰으로 열기" });
    const [popup] = await Promise.all([
      page.waitForEvent("popup"),
      dialog.getByRole("button", { name: "이 PC에서 웹으로 열기", exact: true }).click(),
    ]);
    const params = searchParams(popup.url());
    expect(params.get("keyword")).toBe("喜鼎 星海湾壹号店");
    expect(params.get("callnative")).toBe("0");
    await expect(dialog).toBeHidden();
  });
});

test.describe("phone", () => {
  test.beforeEach(({ isMobile }) => {
    test.skip(!isMobile, "폰 화면 전용");
  });

  test("the place page hides the QR aside and keeps the pinned map button", async ({ page }) => {
    await page.goto("/shanghai/place/shanghai-the-bund");
    await expect(asideOf(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "이 PC에서 웹으로 열기" })).toBeHidden();
    const button = page.getByRole("button", { name: "지도 열기", exact: true });
    await expect(button).toBeVisible();
    await expect(page.getByText("路线", { exact: true })).toBeVisible();
  });

  test("'지도 열기' on a list page goes to the app without a QR dialog", async ({ page }) => {
    await page.goto("/dalian/food");
    await page.locator("article").filter({ hasText: "시딩" }).getByRole("button", { name: "지도 열기", exact: true }).click();
    await expect(page).toHaveURL(/\/amap-app\?zh=/, { timeout: 8000 });
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("my list keeps the city groups on a phone, without the QR button", async ({ page }) => {
    await page.goto("/list?p=dalian/xi-ding,shanghai/shanghai-the-bund");
    await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
    await page.goto("/list");
    await expect(page.getByRole("region", { name: "대련" })).toBeVisible();
    await expect(page.getByRole("region", { name: "상하이" })).toBeVisible();
    await expect(page.getByRole("button", { name: "폰으로 보내기 (QR)" })).toBeHidden();
    await expect(page.getByText("이 브라우저에만 저장돼요. 다른 기기나 일행에게는 ‘링크로 공유’로 보내세요.")).toBeVisible();
  });
});

test.describe("my list on desktop", () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, "PC 화면 전용");
    await page.goto("/list?p=dalian/xi-ding,shanghai/shanghai-the-bund");
    await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
    await page.getByRole("button", { name: "내 리스트 보기" }).click();
    await expect(page.getByRole("heading", { name: /내 리스트\s*2곳/ })).toBeVisible();
  });

  test("shows flat cards with city and category labels instead of city groups", async ({ page }) => {
    await expect(page.getByRole("region", { name: "대련" })).toBeHidden();
    const cards = page.getByRole("listitem").filter({ has: page.getByRole("button", { name: /내 리스트에서 빼기/ }) });
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(0)).toContainText("대련 · 맛집");
    await expect(cards.nth(0)).toContainText("喜鼎海胆水饺");
    await expect(cards.nth(1)).toContainText("상하이 · 여행지");
    await expect(cards.nth(1).getByRole("link", { name: /外滩.*와이탄/ })).toHaveAttribute(
      "href",
      "/shanghai/place/shanghai-the-bund"
    );
    await expect(page.getByText('이 브라우저에만 저장돼요. 여행 중에는 "폰으로 보내기"로 폰에 옮겨 두세요.')).toBeVisible();
  });

  test("'폰으로 보내기 (QR)' encodes a share link with the saved places", async ({ page, baseURL }) => {
    await signIn(page);
    await page.getByRole("button", { name: "폰으로 보내기 (QR)" }).click();
    const dialog = page.getByRole("dialog", { name: "폰으로 보내기" });
    await expect(dialog).toBeVisible();
    const url = new URL((await dialog.getByRole("img", { name: "폰으로 보내기 QR 코드" }).getAttribute("data-qr-url")) ?? "");
    expect(url.origin).toBe(new URL(baseURL ?? "").origin);
    expect(url.pathname).toBe("/list");
    expect(url.searchParams.get("p")?.split(",")).toEqual(["dalian/xi-ding", "shanghai/shanghai-the-bund"]);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("without logging in, the QR opens only once sharing needs no login", async ({ page, baseURL }, testInfo) => {
    await page.getByRole("button", { name: "폰으로 보내기 (QR)" }).click();
    const qr = page.getByRole("dialog", { name: "폰으로 보내기" });
    if (shareNeedsNoLogin(testInfo)) {
      await expect(qr).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(1);
      const url = new URL((await qr.getByRole("img", { name: "폰으로 보내기 QR 코드" }).getAttribute("data-qr-url")) ?? "");
      expect(url.origin + url.pathname).toBe(new URL("/list", baseURL).href);
      expect(url.searchParams.get("p")?.split(",")).toEqual(["dalian/xi-ding", "shanghai/shanghai-the-bund"]);
    } else {
      await expect(page.getByRole("dialog", { name: "로그인하고 링크로 공유하기" })).toBeVisible();
      await expect(qr).toHaveCount(0);
    }
  });

  test("the QR link opens the same list as a shared list", async ({ page }) => {
    await signIn(page);
    await page.getByRole("button", { name: "폰으로 보내기 (QR)" }).click();
    const shared = await page.getByRole("img", { name: "폰으로 보내기 QR 코드" }).getAttribute("data-qr-url");
    await page.goto(shared ?? "");
    await expect(page.getByRole("heading", { name: /공유받은 리스트\s*2곳/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /내 리스트에서 빼기/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "폰으로 보내기 (QR)" })).toHaveCount(0);
  });

  test("빼기 removes a card", async ({ page }) => {
    await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" }).click();
    await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
    await expect(page.getByText("喜鼎海胆水饺")).toHaveCount(0);
    await page.getByRole("button", { name: "와이탄(번드) 내 리스트에서 빼기" }).click();
    await expect(page.getByText("아직 담은 장소가 없어요")).toBeVisible();
  });

  test("'지도 열기' on a card shows the phone QR dialog", async ({ page }) => {
    const card = page.getByRole("listitem").filter({ hasText: "와이탄" });
    await card.getByRole("button", { name: "지도 열기", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "폰으로 열기" });
    await expect(dialog).toBeVisible();
    const params = searchParams(await dialog.getByRole("img", { name: "폰으로 열기 QR 코드" }).getAttribute("data-qr-url"));
    expect(params.get("keyword")).toBe("外滩");
    expect(params.get("callnative")).toBe("1");
  });
});
