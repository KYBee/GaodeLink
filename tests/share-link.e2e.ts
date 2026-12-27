import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const SAVED = ["dalian/xi-ding", "shanghai/shanghai-the-bund"];
const ID = "7k3m9q2xw4";

interface Sent {
  path: string;
  body: Record<string, unknown>;
}

/** 시험용 서버는 /api 를 돌리지 않으므로 브라우저 경계에서 흉내 낸다. */
async function fakeServer(context: BrowserContext, options: { share?: "ok" | "down" | "slow" } = {}) {
  const sent: Sent[] = [];
  await context.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    sent.push({ path, body: route.request().postDataJSON() ?? {} });
    if (path === "/api/share") {
      if (options.share === "down") return route.fulfill({ status: 500, json: { error: "server_error" } });
      if (options.share === "slow") return; // 끝내 답하지 않는다.
      return route.fulfill({ json: { id: ID } });
    }
    return route.fulfill({ json: { ok: true } });
  });
  return sent;
}

/** 폰 공유창이든 PC 복사든, 밖으로 나간 주소를 html 의 data-out 에 적는다. */
async function openList(page: Page, { blockFirst = false } = {}) {
  await page.addInitScript(
    ({ keys, block }) => {
      window.localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(keys));
      window.localStorage.setItem("gaodelink:mylist:name:v1", "대련 여행");
      let blocked = block;
      const out = async (url: string) => {
        // 링크를 기다린 뒤에는 사파리가 공유창과 복사를 막는다.
        if (blocked) throw new DOMException("no gesture", "NotAllowedError");
        document.documentElement.dataset.out = url;
      };
      Object.defineProperty(navigator, "share", { configurable: true, value: (data: ShareData) => out(data.url ?? "") });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: out } });
      document.execCommand = () => !blocked;
      document.addEventListener("click", (event) => {
        if ((event.target as HTMLElement).textContent === "링크 보내기") blocked = false;
      }, true);
    },
    { keys: SAVED, block: blockFirst }
  );
  await page.goto("/list");
}

const press = (page: Page) => page.getByRole("button", { name: "링크로 공유" }).click();
const out = (page: Page) => page.locator("html").getAttribute("data-out");

test("sharing makes a short link without asking for a login", async ({ page, context }) => {
  const sent = await fakeServer(context);
  await openList(page);
  await press(page);
  await expect(page.locator("html")).toHaveAttribute("data-out", new RegExp(`/s/${ID}$`));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(sent).toEqual([{ path: "/api/share", body: { name: "대련 여행", keys: SAVED } }]);

  // 같은 리스트를 다시 보낼 때는 서버를 다시 부르지 않는다.
  await page.evaluate(() => delete document.documentElement.dataset.out);
  await expect(page.getByRole("button", { name: "링크로 공유" })).toBeVisible();
  await press(page);
  await expect(page.locator("html")).toHaveAttribute("data-out", new RegExp(`/s/${ID}$`));
  expect(sent).toHaveLength(1);
});

for (const share of ["down", "slow"] as const) {
  test(`when the server is ${share} the long link is sent instead`, async ({ page, context }) => {
    await fakeServer(context, { share });
    await openList(page);
    await press(page);
    await expect(page.locator("html")).toHaveAttribute("data-out", /\/list\?p=/);
    const url = new URL((await out(page)) ?? "");
    expect(url.searchParams.get("p")?.split(",")).toEqual(SAVED);
    expect(url.searchParams.get("n")).toBe("대련 여행");
  });
}

test("a phone that blocks the share sheet after waiting gets one more button", async ({ page, context }) => {
  await fakeServer(context);
  await openList(page, { blockFirst: true });
  await press(page);
  const ready = page.getByRole("dialog", { name: "링크가 준비됐어요" });
  await expect(ready).toContainText("담아 둔 2곳을 링크 하나로 보내요.");
  expect(await out(page)).toBeNull();
  await ready.getByRole("button", { name: "링크 보내기" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-out", new RegExp(`/s/${ID}$`));
  await expect(ready).toHaveCount(0);
});

test("the QR for my phone carries the short link", async ({ page, context, isMobile }) => {
  test.skip(isMobile, "PC 화면 전용");
  await fakeServer(context);
  await openList(page);
  await page.getByRole("button", { name: "폰으로 보내기 (QR)" }).click();
  await expect(page.getByRole("img", { name: "폰으로 보내기 QR 코드" })).toHaveAttribute("data-qr-url", new RegExp(`/s/${ID}$`));
});

test("inside another app, the list says how to carry it to the real browser", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 800 },
    userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0",
  });
  await fakeServer(context);
  const page = await context.newPage();
  await openList(page);
  await expect(page.getByText("인스타그램·카카오톡 안에서 담은 곳은 크롬이나 사파리에서 안 보여요.")).toBeVisible();
  await context.close();
});

test.describe("counting", () => {
  // 자동 시험 브라우저는 세지 않으므로, 여기서만 사람이 쓰는 브라우저처럼 보이게 한다.
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
    await context.route("https://www.googletagmanager.com/**", (route) =>
      route.fulfill({ contentType: "text/javascript", body: "" })
    );
  });
  test.use({ userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36" });
  const counts = (sent: Sent[]) => sent.filter(({ path }) => path === "/api/count").map(({ body }) => body);

  test("a visit is counted once per tab, and nothing about the browser is sent", async ({ page, context }) => {
    const sent = await fakeServer(context);
    await page.goto("/?utm_source=instagram");
    await expect.poll(() => counts(sent)).toEqual([{ kind: "visit", source: "instagram", first: "ever" }]);
    await page.reload();
    await page.goto("/dalian");
    await expect(page.getByRole("heading").first()).toBeVisible();
    expect(counts(sent)).toHaveLength(1);

    const later = await context.newPage();
    await later.goto("/dalian");
    await expect.poll(() => counts(sent)).toHaveLength(2);
    expect(counts(sent)[1]).toEqual({ kind: "visit", source: "other", first: "no" });
  });

  test("sending and opening a list are counted", async ({ page, context }) => {
    const sent = await fakeServer(context);
    await openList(page);
    await press(page);
    await expect.poll(() => counts(sent).map(({ kind }) => kind)).toEqual(["visit", "share"]);
    const receiver = await context.newPage();
    await receiver.goto("/list?p=dalian/xi-ding");
    await expect.poll(() => counts(sent).slice(2)).toEqual(
      expect.arrayContaining([
        { kind: "visit", source: "link", first: "no" },
        { kind: "open", source: "link", first: "ever" },
      ])
    );
  });

  test("Google gets no list, name or search word", async ({ page, context }) => {
    await fakeServer(context);
    const events = (target: Page) =>
      target.evaluate(() => JSON.stringify((window.dataLayer ?? []).map((item) => Array.from(item as ArrayLike<unknown>))));
    await page.goto("/search?q=양꼬치&utm_source=instagram");
    await expect.poll(() => events(page)).toContain('"page_view"');
    expect(await events(page)).toContain("/search?utm_source=instagram");
    expect(await events(page)).not.toContain(encodeURIComponent("양꼬치"));

    const received = await context.newPage();
    await received.goto(`/list?p=dalian/xi-ding&n=${encodeURIComponent("우리 여행")}`);
    await expect(received.getByRole("heading", { level: 1 })).toContainText("우리 여행");
    expect(await events(received)).toBe("[]");
  });
});
