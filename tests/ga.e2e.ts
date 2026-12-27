import { expect, test, type BrowserContext, type Page } from "@playwright/test";

// 구글 애널리틱스는 허용한 브라우저에서만 불러오는지 본다. 시험용 ID(G-TEST123)는 로그인을 켠 빌드에만 있다(playwright.config.ts).
// 구글로 가는 요청은 모두 가로채 밖으로 나가지 않는다. 구글 태그 대신 빈 스크립트를 주고, 사이트가 dataLayer 에 넣은 것을 읽는다.
// 동의 안내는 자동 시험 브라우저에서 숨으므로(다른 시험을 가리지 않게), 여기서만 init script 로 켠다.
test.beforeEach(({}, testInfo) => {
  test.skip(!["desktop", "mobile"].includes(testInfo.project.name), "시험용 GA ID를 넣은 빌드에서만 본다");
});

const GA_ID = "G-TEST123";
const CONSENT_KEY = "gaodelink:analytics-consent:v1";
const GOOGLE = /^https?:\/\/([^/]+\.)?(google|googletagmanager|google-analytics|googleapis|gstatic|doubleclick|googlesyndication)\.[a-z.]+(\/|$)/;

interface Watch {
  /** 구글 쪽으로 나가려던 요청 주소 */
  google: string[];
  /** 구글 태그(gtag.js) 요청 주소 */
  tags: string[];
}

async function watchGoogle(context: BrowserContext): Promise<Watch> {
  const watch: Watch = { google: [], tags: [] };
  await context.addInitScript(() => window.localStorage.setItem("gaodelink:analytics-test", "1"));
  await context.route(GOOGLE, async (route) => {
    const url = route.request().url();
    watch.google.push(url);
    if (/googletagmanager\.com\/gtag\/js/.test(url)) {
      watch.tags.push(url);
      await route.fulfill({ status: 200, contentType: "application/javascript", body: "window.__gaStub = true;" });
    } else {
      await route.fulfill({ status: 204, body: "" });
    }
  });
  return watch;
}

type Call = unknown[];
const calls = (page: Page): Promise<Call[]> =>
  page.evaluate(() => (window.dataLayer ?? []).map((args) => Array.from(args as ArrayLike<unknown>)));
const events = async (page: Page, name: string) =>
  (await calls(page)).filter((call) => call[0] === "event" && call[1] === name).map((call) => call[2] as Record<string, string>);

const banner = (page: Page) => page.getByRole("region", { name: "방문 통계 동의" });
/** 보내지 않아야 하는 것을 볼 때 틈을 조금 준다. */
const settle = (page: Page) => page.waitForTimeout(800);

async function gaCookies(context: BrowserContext) {
  return (await context.cookies()).filter((cookie) => cookie.name === "_ga" || cookie.name.startsWith("_ga_"));
}

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

test("고르기 전에는 구글 요청이 없고, 거절하면 다시 묻지 않는다", async ({ context, page }) => {
  const watch = await watchGoogle(context);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));

  await page.goto("/");
  await expect(banner(page)).toBeVisible();
  await expect(banner(page)).toContainText("허용하지 않아도 모든 기능을 똑같이 쓸 수 있어요.");
  await expect(banner(page).getByRole("link", { name: "처리방침" })).toHaveAttribute("href", "/privacy#analytics-settings");
  // 허용·거절은 같은 크기
  const allow = await banner(page).getByRole("button", { name: "허용" }).boundingBox();
  const deny = await banner(page).getByRole("button", { name: "거절" }).boundingBox();
  expect(Math.round(allow!.width)).toBe(Math.round(deny!.width));
  expect(Math.round(allow!.height)).toBe(Math.round(deny!.height));

  await settle(page);
  expect(watch.google).toEqual([]);
  expect(await page.evaluate(() => window.dataLayer)).toBeUndefined();
  expect(await gaCookies(context)).toEqual([]);

  await banner(page).getByRole("button", { name: "거절" }).click();
  await expect(banner(page)).toBeHidden();
  expect(JSON.parse((await page.evaluate((key) => localStorage.getItem(key), CONSENT_KEY))!)).toMatchObject({
    choice: "denied",
  });

  await page.reload();
  await settle(page);
  await expect(banner(page)).toBeHidden();
  await page.goto(`/search?q=${encodeURIComponent("상하이")}`);
  await settle(page);
  await expect(banner(page)).toBeHidden();
  expect(watch.google).toEqual([]);
  expect(await gaCookies(context)).toEqual([]);
  // 안내가 있어도 화면 그리기가 어긋나지 않는다(React #418 등).
  expect(errors.filter((text) => /#418|#423|#425|hydrat/i.test(text))).toEqual([]);
});

test("허용하면 구글 태그를 불러오고, 정리한 주소로만 화면 조회를 보낸다", async ({ context, page, baseURL }) => {
  const watch = await watchGoogle(context);
  await page.goto(`/search?q=${encodeURIComponent("상하이")}&utm_source=instagram&utm_term=secret`);
  await settle(page);
  expect(watch.google).toEqual([]);

  await banner(page).getByRole("button", { name: "허용" }).click();
  await expect(banner(page)).toBeHidden();
  await expect.poll(() => watch.tags.length).toBe(1);
  expect(new URL(watch.tags[0]).searchParams.get("id")).toBe(GA_ID);

  const all = await calls(page);
  expect(all[0]).toEqual([
    "consent",
    "default",
    { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" },
  ]);
  const config = all.find((call) => call[0] === "config");
  expect(config?.[1]).toBe(GA_ID);
  expect(config?.[2]).toMatchObject({
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    cookie_expires: 60 * 24 * 60 * 60,
  });
  expect(await events(page, "page_view")).toEqual([
    { page_location: `${baseURL}/search?utm_source=instagram`, page_title: "검색", page_referrer: "" },
  ]);
  const text = JSON.stringify(all);
  expect(text).not.toContain("상하이");
  expect(text).not.toContain(encodeURIComponent("상하이"));
  expect(text).not.toContain("secret");

  // 받은 리스트: 화면 조회 없이 열기만, 주소는 /list 뿐
  const name = "우리 여행";
  await page.goto(`/list?p=dalian/xi-ding,shanghai/shanghai-the-bund&n=${encodeURIComponent(name)}`);
  await expect.poll(async () => (await events(page, "open_shared")).length).toBe(1);
  expect(await events(page, "page_view")).toEqual([]);
  expect(await events(page, "open_shared")).toEqual([
    { places: 2, page_location: `${baseURL}/list`, page_title: "리스트", page_referrer: "" },
  ]);
  const listText = JSON.stringify(await calls(page));
  expect(listText).not.toContain("p=");
  expect(listText).not.toContain("xi-ding");
  expect(listText).not.toContain(name);
  expect(listText).not.toContain(encodeURIComponent(name));

  // 화면 안에서 옮기면 새 화면 조회, 앞 화면이 리퍼러
  await page.goto("/");
  await expect.poll(async () => (await events(page, "page_view")).length).toBe(1);
  await page.getByRole("link", { name: "개인정보 처리방침" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect.poll(async () => (await events(page, "page_view")).length).toBe(2);
  expect((await events(page, "page_view"))[1]).toEqual({
    page_location: `${baseURL}/privacy`,
    page_title: "개인정보 처리방침",
    page_referrer: `${baseURL}/`,
  });
  // 고른 뒤에는 다시 묻지 않는다.
  await expect(banner(page)).toBeHidden();
  // 쿠키는 빈 스크립트라 생기지 않고, 구글 쪽으로는 태그 요청만 갔다.
  expect(watch.google.every((url) => /googletagmanager\.com\/gtag\/js/.test(url))).toBe(true);
});

test("처리방침의 분석 설정에서 끄면 바로 멈추고 _ga 쿠키를 지운다", async ({ context, page, baseURL }) => {
  const watch = await watchGoogle(context);
  // 새 방침이 시행된 뒤(분석 설정이 보이는 때)
  await page.clock.setFixedTime(new Date("2099-01-02T12:00:00+09:00"));
  await page.goto("/privacy#analytics-settings");
  const settings = page.locator("#analytics-settings");
  await expect(settings).toContainText("구글 애널리틱스: 아직 고르지 않음");
  await settings.getByRole("button", { name: "허용하기" }).click();
  await expect(settings).toContainText("구글 애널리틱스: 허용");
  await expect(banner(page)).toBeHidden();
  await expect.poll(() => watch.tags.length).toBe(1);

  // 구글이 만들었을 쿠키를 흉내 낸다.
  await context.addCookies([
    { name: "_ga", value: "GA1.1.111.222", url: baseURL! },
    { name: "_ga_TEST123", value: "GS1.1.333", url: baseURL! },
    { name: "keep", value: "1", url: baseURL! },
  ]);
  expect(await gaCookies(context)).toHaveLength(2);

  await settings.getByRole("button", { name: "거절로 바꾸기" }).click();
  await expect(settings).toContainText("구글 애널리틱스: 거절");
  await expect(settings.getByRole("status")).toContainText("분석 쿠키를 지우고");
  expect(await page.evaluate((id) => (window as unknown as Record<string, unknown>)[`ga-disable-${id}`], GA_ID)).toBe(true);
  expect((await calls(page)).at(-1)).toEqual(["consent", "update", { analytics_storage: "denied" }]);
  expect(await gaCookies(context)).toEqual([]);
  expect((await context.cookies()).map((cookie) => cookie.name)).toContain("keep");
  expect(JSON.parse((await page.evaluate((key) => localStorage.getItem(key), CONSENT_KEY))!)).toMatchObject({
    choice: "denied",
  });

  // 끈 뒤에는 화면을 옮겨도 더 보내지 않고, 새로 열어도 태그를 부르지 않는다.
  const before = (await calls(page)).length;
  await page.evaluate(() => history.pushState(null, "", "/privacy?x=1"));
  await settle(page);
  expect(await calls(page)).toHaveLength(before);
  await page.goto("/");
  await settle(page);
  expect(watch.tags).toHaveLength(1);
  await expect(banner(page)).toBeHidden();
});

test("운영자 숫자 화면에는 안내가 뜨지 않는다", async ({ context, page }) => {
  const watch = await watchGoogle(context);
  await page.goto("/stats");
  await settle(page);
  await expect(banner(page)).toBeHidden();
  expect(watch.google).toEqual([]);
});

test("폰 장소 상세: 안내가 아래 '지도 열기'를 가리지 않고, 거절은 한 번에", async ({ context, page, isMobile }) => {
  test.skip(!isMobile, "폰 화면 아래 막대만 본다");
  await watchGoogle(context);
  await page.goto("/dalian/place/xi-ding");
  const bar = page.locator("div.fixed.bottom-0").filter({ has: page.getByRole("button", { name: /^지도 열기/ }) });
  const button = bar.getByRole("button", { name: /^지도 열기/ });
  await expect(button).toBeVisible();
  await expect(banner(page)).toBeVisible();
  // 안내가 자리를 잡을 때까지(아래 막대를 재고 그 위로 올라간다)
  await expect
    .poll(async () => {
      const box = await banner(page).boundingBox();
      const target = await button.boundingBox();
      return box && target ? Math.round(box.y + box.height) <= Math.round(target.y) : false;
    })
    .toBe(true);
  const box = (await banner(page).boundingBox())!;
  const viewport = page.viewportSize()!;
  // 너무 크지 않게: 폰 화면 높이의 4분의 1 이하
  expect(box.height).toBeLessThanOrEqual(viewport.height / 4);
  // 지도 열기 버튼의 가운데를 누르면 그 버튼이 눌린다(안내가 덮지 않음).
  const target = (await button.boundingBox())!;
  const hit = await page.evaluate(
    ([x, y]) => document.elementFromPoint(x, y)?.closest("button")?.textContent ?? "",
    [target.x + target.width / 2, target.y + target.height / 2]
  );
  expect(hit).toMatch(/^지도 열기/);

  await banner(page).getByRole("button", { name: "거절" }).click();
  await expect(banner(page)).toBeHidden();
});
