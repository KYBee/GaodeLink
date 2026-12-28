import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { createFakeAccount } from "./fixtures/fakeAccount";

// 공유 버튼에서 짧은 링크(/s/{id})를 만드는지 본다. 짧은 링크를 켠 로그인 끈 빌드(playwright.config.ts)에서 돈다.
// 시험용 서버는 /api 를 돌리지 않으므로 POST /api/public/share 를 브라우저 경계에서 흉내 낸다.
const SAVED = ["dalian/xi-ding", "shanghai/shanghai-the-bund"];
const ID = "7k3m9q2xw4";

type Answer = { status: 200; id?: string } | { status: 404 | 429 | 503 } | { slowMs: number };

/** 짧은 링크 요청을 모은다. */
async function fakeShare(context: BrowserContext, answer: Answer = { status: 200 }) {
  const sent: Array<Record<string, unknown>> = [];
  await context.route("**/api/public/share", async (route) => {
    sent.push(route.request().postDataJSON() as Record<string, unknown>);
    if ("slowMs" in answer) {
      await new Promise((resolve) => setTimeout(resolve, answer.slowMs));
      // 화면은 이미 끊고 긴 링크로 보냈다.
      await route.fulfill({ status: 200, json: { id: ID } }).catch(() => {});
      return;
    }
    if (answer.status === 200) await route.fulfill({ status: 200, json: { id: answer.id ?? ID } });
    else await route.fulfill({ status: answer.status, json: { error: "x" } });
  });
  return sent;
}

/**
 * 담아 둔 리스트를 열고, 폰 공유창이든 복사든 밖으로 나간 주소를 html 의 data-out 에 적는다.
 * blockFirst: 처음 한 번은 사파리처럼 공유창을 막는다(NotAllowedError). 복사도 막는다.
 */
async function openList(page: Page, { blockFirst = false } = {}) {
  await page.addInitScript(
    ({ keys, block }) => {
      window.localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(keys));
      window.localStorage.setItem("gaodelink:mylist:name:v1", "대련 여행");
      let blocked = block;
      const out = (url: string) => {
        const html = document.documentElement;
        html.dataset.out = url;
        html.dataset.outCount = String(Number(html.dataset.outCount ?? 0) + 1);
      };
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (data: ShareData) => {
          if (blocked) {
            blocked = false;
            throw new DOMException("user activation expired", "NotAllowedError");
          }
          out(data.url ?? "");
        },
      });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            if (block && !document.querySelector("dialog[open]")) throw new DOMException("denied", "NotAllowedError");
            out(text);
          },
        },
      });
    },
    { keys: SAVED, block: blockFirst }
  );
  await page.goto("/list");
  await expect(page.getByRole("button", { name: "링크로 공유" })).toBeVisible();
}

const press = (page: Page) => page.getByRole("button", { name: "링크로 공유" }).click();
const out = (page: Page) => page.locator("html").getAttribute("data-out");

async function sentLongLink(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-out", /\/list\?p=/);
  const url = new URL((await out(page)) ?? "");
  expect(url.searchParams.get("p")?.split(",")).toEqual(SAVED);
  expect(url.searchParams.get("n")).toBe("대련 여행");
}

test.describe("with short links on", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "login-off", "짧은 링크를 켠 빌드에서만 본다");
  });

  test("sharing hands over /s/<id>, made only when the button is pressed, and the same list reuses it", async ({ page, context }) => {
    const sent = await fakeShare(context);
    await openList(page);
    // 화면을 열기만 해서는 만들지 않는다.
    await page.waitForTimeout(500);
    expect(sent).toEqual([]);

    await press(page);
    await expect(page.locator("html")).toHaveAttribute("data-out", new RegExp(`/s/${ID}$`));
    expect(new URL((await out(page)) ?? "").pathname).toBe(`/s/${ID}`);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(sent).toEqual([{ name: "대련 여행", keys: SAVED }]);

    // 같은 탭, 같은 리스트는 서버를 다시 부르지 않는다.
    await press(page);
    await expect(page.locator("html")).toHaveAttribute("data-out-count", "2");
    expect(new URL((await out(page)) ?? "").pathname).toBe(`/s/${ID}`);
    expect(sent).toHaveLength(1);
  });

  test("a slow server (over 1.5 s) gets the long link instead", async ({ page, context }) => {
    const sent = await fakeShare(context, { slowMs: 4000 });
    await openList(page);
    const started = Date.now();
    await press(page);
    await sentLongLink(page);
    expect(Date.now() - started).toBeLessThan(3500);
    expect(sent).toHaveLength(1);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  for (const status of [503, 429, 404] as const) {
    test(`a ${status} answer gets the long link right away, with no error shown`, async ({ page, context }) => {
      const sent = await fakeShare(context, { status });
      await openList(page);
      await press(page);
      await sentLongLink(page);
      expect(sent).toHaveLength(1);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByText("링크를 복사하지 못했어요", { exact: false })).toHaveCount(0);
    });
  }

  test("when Safari blocks the share sheet after waiting, '링크가 준비됐어요' sends the short link on the next tap", async ({ page, context }) => {
    // 공유 숫자가 한 번만 가는지도 본다. 자동 시험 브라우저는 세지 않아서 여기서만 사람처럼 보이게 한다.
    const counts: Array<Record<string, unknown>> = [];
    await context.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, "webdriver", { configurable: true, get: () => false });
    });
    await context.route("**/api/public/count", async (route) => {
      counts.push(route.request().postDataJSON() as Record<string, unknown>);
      await route.fulfill({ status: 204 });
    });
    await fakeShare(context);
    await openList(page, { blockFirst: true });
    await press(page);

    const ready = page.getByRole("dialog", { name: "링크가 준비됐어요" });
    await expect(ready).toBeVisible();
    await expect(ready).toContainText("2곳을 담은 링크예요.");
    await expect(ready.getByRole("button", { name: "링크 복사" })).toBeVisible();
    expect(await out(page)).toBeNull();

    await ready.getByRole("button", { name: "보내기", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-out", new RegExp(`/s/${ID}$`));
    await expect(ready).toHaveCount(0);
    await expect.poll(() => counts.filter((body) => body.kind === "share").length).toBe(1);
    await page.waitForTimeout(500);
    expect(counts.filter((body) => body.kind === "share")).toHaveLength(1);
  });

  test("'링크 복사' in the ready sheet copies the short link", async ({ page, context }) => {
    await fakeShare(context);
    await openList(page, { blockFirst: true });
    await press(page);
    const ready = page.getByRole("dialog", { name: "링크가 준비됐어요" });
    await ready.getByRole("button", { name: "링크 복사" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-out", new RegExp(`/s/${ID}$`));
    await expect(ready).toHaveCount(0);
    await expect(page.getByRole("button", { name: "링크 복사됨" })).toBeVisible();
  });

  test("closing the ready sheet changes nothing, and the next tap shares the made link at once", async ({ page, context }) => {
    const sent = await fakeShare(context);
    await openList(page, { blockFirst: true });
    await press(page);
    const ready = page.getByRole("dialog", { name: "링크가 준비됐어요" });
    await ready.getByRole("button", { name: "닫기" }).click();
    await expect(ready).toHaveCount(0);
    expect(await out(page)).toBeNull();
    await expect(page.getByRole("button", { name: "링크로 공유" })).toBeVisible();
    await expect(page.getByText("링크를 복사하지 못했어요", { exact: false })).toHaveCount(0);

    // 이미 만든 링크라 기다리지 않고 바로 공유창이 열린다.
    await press(page);
    await expect(page.locator("html")).toHaveAttribute("data-out", new RegExp(`/s/${ID}$`));
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(sent).toHaveLength(1);
  });
});

test("with short links off, sharing sends no request and hands over the long link", async ({ page, context }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "짧은 링크를 끈 빌드(로그인 켠 빌드)의 폰에서 본다");
  // 이 빌드는 로그인 없는 공유를 2099-01-01 부터 켠다(playwright.config.ts). 그날이 지난 것처럼 시계를 옮긴다.
  await page.clock.setFixedTime(new Date("2099-01-01T00:00:05+09:00"));
  const account = createFakeAccount();
  await account.attach(context);
  await openList(page);
  await press(page);
  await sentLongLink(page);
  expect(account.calls.filter((call) => call.includes("/api/public/share"))).toEqual([]);
});
