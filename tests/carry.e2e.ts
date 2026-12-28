import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";

// 사파리·크롬으로 옮기기. 앱 안의 화면에서는 위에 크게, 보통 브라우저에서는 아래에 작게 둔다.
const CARRY = "사파리·크롬으로 옮기기";
const IPHONE_INSTAGRAM =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0";
const SAVED = ["dalian/xi-ding", "shanghai/shanghai-the-bund"];

/** 복사한 주소를 html 의 data-out 에 적는다. fail 이면 복사가 막힌 앱 안의 화면처럼 둘 다 실패한다. */
async function stubClipboard(context: BrowserContext, fail = false) {
  await context.addInitScript((blocked) => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          if (blocked) throw new DOMException("blocked", "NotAllowedError");
          document.documentElement.dataset.out = text;
        },
      },
    });
    if (blocked) document.execCommand = () => false;
  }, fail);
}

async function seed(page: Page, keys: string[], name = "") {
  await page.goto("/list");
  await page.evaluate(
    ([list, listName]) => {
      window.localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(list));
      if (listName) window.localStorage.setItem("gaodelink:mylist:name:v1", String(listName));
    },
    [keys, name] as const
  );
}

const storedKeys = (page: Page) =>
  page.evaluate(() => JSON.parse(window.localStorage.getItem("gaodelink:mylist:v1") ?? "[]") as string[]);

async function copiedUrl(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-out", /^http/);
  return new URL((await page.locator("html").getAttribute("data-out")) ?? "");
}

const carryPath = (keys: string[], name = "") => {
  const params = new URLSearchParams({ p: keys.join(",") });
  if (name) params.set("n", name);
  params.set("carry", "1");
  return `/list?${params.toString()}`;
};

async function inAppPage(browser: Browser, baseURL: string | undefined) {
  const context = await browser.newContext({
    baseURL,
    userAgent: IPHONE_INSTAGRAM,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await stubClipboard(context);
  return { context, page: await context.newPage() };
}

test("inside Instagram, my list starts with a card that copies a long carry link", async ({ browser, baseURL }) => {
  const { context, page } = await inAppPage(browser, baseURL);
  await seed(page, SAVED, "대련 여행");
  await page.reload();

  const card = page.getByRole("region", { name: CARRY });
  await expect(card).toContainText("인스타그램 안에서 담은 곳은 사파리에서 바로 보이지 않아요");
  const place = page.getByRole("link", { name: /外滩/ }).filter({ visible: true });
  expect((await card.boundingBox())!.y).toBeLessThan((await place.boundingBox())!.y);
  // 아래쪽 작은 버튼은 두지 않는다.
  await expect(page.getByRole("button", { name: CARRY })).toHaveCount(1);

  await card.getByRole("button", { name: CARRY }).click();
  await expect(page.getByRole("dialog", { name: "복사했어요" })).toContainText("사파리 주소창에 붙여 넣으세요.");
  const url = await copiedUrl(page);
  expect(url.pathname).toBe("/list");
  expect(url.searchParams.get("p")?.split(",")).toEqual(SAVED);
  expect(url.searchParams.get("n")).toBe("대련 여행");
  expect(url.searchParams.get("carry")).toBe("1");
  await context.close();
});

test("inside an app, a received list also offers the move card", async ({ browser, baseURL }) => {
  const { context, page } = await inAppPage(browser, baseURL);
  await page.goto(`/list?p=dalian/xi-ding&n=${encodeURIComponent("친구 리스트")}`);
  const card = page.getByRole("region", { name: CARRY });
  await expect(card).toContainText("인스타그램 안에서 담으면 사파리에서는 보이지 않아요");
  await card.getByRole("button", { name: CARRY }).click();
  const url = await copiedUrl(page);
  expect(url.searchParams.get("p")).toBe("dalian/xi-ding");
  expect(url.searchParams.get("n")).toBe("친구 리스트");
  expect(url.searchParams.get("carry")).toBe("1");
  await context.close();
});

test("in a normal browser the move action is small and below the places", async ({ page, context, isMobile }) => {
  await stubClipboard(context);
  await seed(page, SAVED);
  await page.reload();
  await expect(page.getByRole("heading", { name: /내 리스트\s*2곳/ })).toBeVisible();
  await expect(page.getByRole("region", { name: CARRY })).toHaveCount(0);
  const action = page.getByRole("button", { name: CARRY });
  const place = page.getByRole("link", { name: /外滩/ }).filter({ visible: true });
  expect((await action.boundingBox())!.y).toBeGreaterThan((await place.boundingBox())!.y);

  await action.click();
  await expect(page.getByRole("dialog", { name: "복사했어요" })).toContainText(
    isMobile ? "크롬 주소창에 붙여 넣으세요." : "사파리나 크롬 주소창에 붙여 넣으세요."
  );
  const url = await copiedUrl(page);
  expect(url.searchParams.get("p")?.split(",")).toEqual(SAVED);
  expect(url.searchParams.has("n")).toBe(false);
  expect(url.searchParams.get("carry")).toBe("1");
});

test("when copying is blocked, the address is shown to copy by hand", async ({ page, context }) => {
  await stubClipboard(context, true);
  await seed(page, SAVED);
  await page.reload();
  await page.getByRole("button", { name: CARRY }).click();
  const sheet = page.getByRole("dialog", { name: CARRY });
  await expect(sheet).toContainText("아래 주소를 직접 복사해 주세요.");
  const box = sheet.getByLabel("공유 주소");
  const url = new URL(await box.inputValue());
  expect(url.searchParams.get("p")?.split(",")).toEqual(SAVED);
  expect(url.searchParams.get("carry")).toBe("1");
  await sheet.getByRole("button", { name: "닫기" }).click();
  await expect(sheet).toHaveCount(0);
});

test("a carry link opens as a list to save in this browser and keeps what is already here", async ({ page }) => {
  await seed(page, ["dalian/heytea", "dalian/xi-ding"]);
  await page.goto(carryPath(SAVED, "대련 여행"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("가져온 2곳");
  await expect(page.getByText("대련 여행", { exact: true })).toBeVisible();
  // 받은 공유 화면이 아니다.
  await expect(page.getByText("공유받은 리스트", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "내 리스트에 모두 담기" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: CARRY })).toHaveCount(0);

  await page.getByRole("button", { name: "이 브라우저에 저장하기" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "1곳을 이 브라우저에 저장했어요. 이미 있던 1곳은 그대로 두었어요."
  );
  expect(await storedKeys(page)).toEqual(["dalian/heytea", "dalian/xi-ding", "shanghai/shanghai-the-bund"]);

  await page.getByRole("button", { name: "내 리스트 보기" }).first().click();
  await expect(page).toHaveURL(/\/list$/);
  await expect(page.getByRole("heading", { name: /내 리스트\s*3곳/ })).toBeVisible();
  // 이 브라우저에 이름이 없었으니 가져온 이름을 쓴다.
  await expect(page.getByLabel("리스트 이름")).toHaveValue("대련 여행");
});

test("a carried name does not replace the name this browser already has", async ({ page }) => {
  await seed(page, ["dalian/heytea"], "상하이 먹방");
  await page.goto(carryPath(SAVED, "대련 여행"));
  await page.getByRole("button", { name: "이 브라우저에 저장하기" }).click();
  await expect(page.getByRole("status")).toHaveText("2곳을 이 브라우저에 저장했어요.");
  await page.getByRole("button", { name: "내 리스트 보기" }).first().click();
  await expect(page.getByLabel("리스트 이름")).toHaveValue("상하이 먹방");
});

test("a carry link into a full list says how many places did not fit", async ({ page }) => {
  const full = Array.from({ length: 99 }, (_, i) => `dalian/old-${i}`);
  await seed(page, full);
  await page.goto(carryPath(SAVED));
  await page.getByRole("button", { name: "이 브라우저에 저장하기" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "1곳을 이 브라우저에 저장했어요. 리스트는 100곳까지라 1곳은 저장하지 못했어요."
  );
  expect(await storedKeys(page)).toEqual([...full, "dalian/xi-ding"]);
});

test("a received link without carry still works as before", async ({ page }) => {
  await page.goto(`/list?p=dalian/xi-ding&n=${encodeURIComponent("친구 리스트")}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("친구 리스트 1곳");
  await expect(page.getByText("공유받은 리스트", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "이 브라우저에 저장하기" })).toHaveCount(0);
  await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
  await expect(page.getByRole("button", { name: "모두 담았어요" })).toBeDisabled();
  expect(await storedKeys(page)).toEqual(["dalian/xi-ding"]);
});
