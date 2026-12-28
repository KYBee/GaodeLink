import { expect, test, type BrowserContext, type Page, type Request } from "@playwright/test";

// 방문·공유·받은 링크 열기를 세는지 본다. 숫자 세기를 켠 로그인 끈 빌드(playwright.config.ts)에서만 돈다.
// 숫자 세기는 자동 시험 브라우저를 세지 않으므로, 여기서만 navigator.webdriver 를 false 로 바꾼다.
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "login-off", "숫자 세기를 켠 빌드에서만 본다");
});

const SAVED = ["dalian/xi-ding", "shanghai/shanghai-the-bund"];
const DESKTOP_CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

interface Sent {
  body: Record<string, unknown>;
  cookie: string | undefined;
}

type Answer = "ok" | "fail" | "abort";

/** 이 브라우저(context)의 숫자 요청을 모은다. answer 로 서버가 멈춘 모습도 만든다. */
async function watchCounts(context: BrowserContext, answer: Answer = "ok") {
  const sent: Sent[] = [];
  await context.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { configurable: true, get: () => false });
  });
  await context.route("**/api/public/count", async (route) => {
    const request: Request = route.request();
    sent.push({ body: request.postDataJSON() as Record<string, unknown>, cookie: await request.headerValue("cookie") ?? undefined });
    if (answer === "abort") await route.abort("failed");
    else await route.fulfill({ status: answer === "fail" ? 500 : 204 });
  });
  return sent;
}

const kinds = (sent: Sent[], kind: string) => sent.filter((item) => item.body.kind === kind);

/** 보낼 틈을 조금 준다. 보내지 않아야 하는 것을 볼 때 쓴다. */
const settle = (page: Page) => page.waitForTimeout(600);

async function seedList(context: BrowserContext) {
  await context.addInitScript((keys) => {
    window.localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(keys));
  }, SAVED);
}

test("a tab counts one visit across in-page moves and reloads, and sends no cookie", async ({ context, page, baseURL }) => {
  const sent = await watchCounts(context);
  // 쿠키가 있어도 실리지 않아야 한다.
  await context.addCookies([{ name: "probe", value: "1", url: baseURL! }]);

  await page.goto("/");
  await expect.poll(() => kinds(sent, "visit").length).toBe(1);
  const [visit] = kinds(sent, "visit");
  expect(Object.keys(visit.body).sort()).toEqual(["first", "kind", "source"]);
  expect(visit.body).toEqual({ kind: "visit", source: "other", first: "ever" });
  expect(visit.cookie).toBeUndefined();

  // 화면 안에서 옮겨 다녀도(새로 불러오지 않음) 더 세지 않는다.
  await page.evaluate(() => ((window as unknown as { stayed: boolean }).stayed = true));
  await page.getByRole("link", { name: "개인정보 처리방침" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  expect(await page.evaluate(() => (window as unknown as { stayed?: boolean }).stayed)).toBe(true);
  // 같은 탭에서 새로 고쳐도 탭에 적어 둔 것이 있어 보내지 않는다.
  await page.reload();
  await page.reload();
  await settle(page);
  expect(kinds(sent, "visit")).toHaveLength(1);

  // 새 탭은 따로 센다. 오늘 이미 센 브라우저라 '처음'이 아니다.
  const second = await context.newPage();
  await second.goto("/");
  await expect.poll(() => kinds(sent, "visit").length).toBe(2);
  expect(kinds(sent, "visit")[1].body).toEqual({ kind: "visit", source: "other", first: "no" });
  expect(sent.every((item) => item.cookie === undefined)).toBe(true);
});

test("utm_source=instagram is counted as coming from Instagram", async ({ context, page }) => {
  const sent = await watchCounts(context);
  await page.goto("/cardnews?utm_source=instagram");
  await expect.poll(() => kinds(sent, "visit").length).toBe(1);
  expect(kinds(sent, "visit")[0].body.source).toBe("instagram");
});

test("the operator's stats page is not counted as a visit", async ({ context, page }) => {
  const sent = await watchCounts(context);
  await page.goto("/stats");
  await expect(page.locator("[data-stats]")).toBeVisible();
  await settle(page);
  expect(sent).toEqual([]);
});

test("sharing through the share sheet counts one share; closing the sheet counts none", async ({ context, page }) => {
  const sent = await watchCounts(context);
  await seedList(context);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        const times = Number(document.documentElement.dataset.shares ?? "0") + 1;
        document.documentElement.dataset.shares = String(times);
        // 두 번째부터는 공유창을 닫은 것처럼 한다.
        if (times > 1) throw new DOMException("closed", "AbortError");
      },
    });
  });
  await page.goto("/list");
  const share = page.getByRole("button", { name: "링크로 공유" });
  await share.click();
  await expect(page.locator("html")).toHaveAttribute("data-shares", "1");
  await expect.poll(() => kinds(sent, "share").length).toBe(1);
  expect(kinds(sent, "share")[0].body).toEqual({ kind: "share", source: "other", first: "ever" });

  await share.click();
  await expect(page.locator("html")).toHaveAttribute("data-shares", "2");
  await settle(page);
  expect(kinds(sent, "share")).toHaveLength(1);
});

test("copying the link when there is no share sheet counts one share", async ({ context, page }) => {
  const sent = await watchCounts(context);
  await seedList(context);
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => void (document.documentElement.dataset.copied = text) },
    });
  });
  await page.goto("/list");
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await expect(page.getByRole("button", { name: "링크 복사됨" })).toBeVisible();
  await expect.poll(() => kinds(sent, "share").length).toBe(1);
});

test("opening a received list counts one open from a link", async ({ context, page }) => {
  const sent = await watchCounts(context);
  await page.goto(`/list?p=${SAVED.join(",")}&n=${encodeURIComponent("대련 여행")}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("대련 여행 2곳");
  await expect.poll(() => kinds(sent, "open").length).toBe(1);
  expect(kinds(sent, "open")[0].body).toEqual({ kind: "open", source: "link", first: "ever" });
  expect(kinds(sent, "visit")[0].body.source).toBe("link");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("대련 여행 2곳");
  await settle(page);
  expect(kinds(sent, "open")).toHaveLength(1);
  // 보낸 값에 리스트 이름이나 장소가 없다.
  expect(JSON.stringify(sent)).not.toMatch(/dalian|shanghai|대련/);
});

test("a received link whose places are all gone is not counted as an open", async ({ context, page }) => {
  const sent = await watchCounts(context);
  await page.goto("/list?p=nowhere/none");
  await expect(page.getByText("이 링크의 장소를 찾지 못했어요")).toBeVisible();
  await settle(page);
  expect(kinds(sent, "open")).toEqual([]);
});

test("opening a carry link is not counted as an open", async ({ context, page }) => {
  const sent = await watchCounts(context);
  await page.goto(`/list?p=${SAVED.join(",")}&carry=1`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("가져온 2곳");
  await expect.poll(() => kinds(sent, "visit").length).toBe(1);
  await settle(page);
  expect(kinds(sent, "open")).toEqual([]);
  expect(kinds(sent, "visit")[0].body.source).not.toBe("link");
});

for (const answer of ["fail", "abort"] as const) {
  test(`when the count server is down (${answer}), lists, sharing and maps still work`, async ({ context, page, browser, baseURL }) => {
    const sent = await watchCounts(context, answer);
    await seedList(context);
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (data: ShareData) => void (document.documentElement.dataset.shared = data.url ?? ""),
      });
    });

    // 받은 리스트가 열리고 담긴다.
    await page.goto(`/list?p=${SAVED[0]}&n=${encodeURIComponent("받은 리스트")}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("받은 리스트 1곳");
    await expect.poll(() => kinds(sent, "open").length).toBe(1);

    // 내 리스트에서 공유가 된다.
    await page.goto("/list");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/내 리스트\s*2곳/);
    await page.getByRole("button", { name: "링크로 공유" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-shared", /\/list\?p=/);
    await expect.poll(() => kinds(sent, "share").length).toBe(1);
    // 서버에 닿지 못한 방문은 되돌려서 다음에 다시 센다.
    await page.reload();
    await expect.poll(() => kinds(sent, "visit").length).toBeGreaterThan(1);

    // PC에서 지도 열기를 누르면 폰으로 넘기는 창이 뜬다.
    const pc = await browser.newContext({ baseURL, userAgent: DESKTOP_CHROME, viewport: { width: 1280, height: 800 } });
    const pcSent = await watchCounts(pc, answer);
    await seedList(pc);
    const pcPage = await pc.newPage();
    await pcPage.goto("/list");
    await expect.poll(() => kinds(pcSent, "visit").length).toBe(1);
    await pcPage.getByRole("button", { name: /지도 열기/ }).filter({ visible: true }).first().click();
    await expect(pcPage.getByRole("dialog", { name: "폰으로 열기" })).toBeVisible();
    await pc.close();
  });
}
