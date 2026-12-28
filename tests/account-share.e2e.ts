import { expect, test, type Page } from "@playwright/test";
import { createFakeAccount } from "./fixtures/fakeAccount";

const SAVED = ["dalian/xi-ding", "shanghai/shanghai-the-bund"];
const askCard = (page: Page) => page.getByRole("dialog", { name: "로그인하고 링크로 공유하기" });
const readyCard = (page: Page) => page.getByRole("dialog", { name: "이제 링크를 보낼 수 있어요" });
const returnNote = (page: Page) => page.evaluate(() => window.localStorage.getItem("gaodelink:login-return"));

/** 폰 공유창이든 PC 복사든, 밖으로 나간 주소를 html 의 data-out 에 적는다. */
async function openList(page: Page, name = "대련 여행") {
  await page.addInitScript(() => {
    const out = (url: string) => {
      document.documentElement.dataset.out = url;
    };
    Object.defineProperty(navigator, "share", { configurable: true, value: async (data: ShareData) => out(data.url ?? "") });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => out(text) } });
  });
  await page.goto("/list");
  await page.evaluate(
    ([keys, listName]) => {
      window.localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(keys));
      window.localStorage.setItem("gaodelink:mylist:name:v1", String(listName));
    },
    [SAVED, name] as const
  );
  await page.reload();
}

const sentPlaces = async (page: Page) => {
  await expect(page.locator("html")).toHaveAttribute("data-out", /^http/);
  const url = new URL((await page.locator("html").getAttribute("data-out")) ?? "");
  return { keys: url.searchParams.get("p")?.split(","), name: url.searchParams.get("n") };
};

test("sharing asks for a login first and makes no link", async ({ page, context, isMobile }) => {
  const account = createFakeAccount();
  await account.attach(context);
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await expect(askCard(page)).toContainText("담아 둔 2곳을 링크 하나로 보내요.");
  expect(await page.locator("html").getAttribute("data-out")).toBeNull();
  await askCard(page).getByRole("button", { name: "다음에 할게요" }).click();
  await expect(askCard(page)).toHaveCount(0);

  if (!isMobile) {
    await page.getByRole("button", { name: "폰으로 보내기 (QR)" }).click();
    await expect(askCard(page)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(1);
  }
  expect(account.calls).toEqual([]);
});

test("with Kakao login on, sharing needs no login once the share switch opens", async ({ page, context }) => {
  // 이 빌드의 켜는 날(2099-01-01, playwright.config.ts)이 지난 것처럼 시계를 옮긴다. 한국 0시 직후.
  await page.clock.setFixedTime(new Date("2099-01-01T00:00:05+09:00"));
  const account = createFakeAccount();
  await account.attach(context);
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  expect(await sentPlaces(page)).toEqual({ keys: SAVED, name: "대련 여행" });
  await expect(askCard(page)).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(account.calls).toEqual([]);
});

test("after logging in, the list I was about to share is ready to send", async ({ page, context }) => {
  const account = createFakeAccount();
  await account.attach(context);
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await askCard(page).getByRole("link", { name: "카카오 로그인" }).click();
  await expect(page).toHaveTitle("카카오 로그인 화면");

  await page.goto("/list?login=new");
  await page.getByLabel("만 14세 이상이에요").check();
  await page.getByRole("button", { name: "시작하기" }).click();
  await expect(readyCard(page)).toContainText("가입했어요.");
  await expect(readyCard(page).getByRole("button")).toHaveCount(2);
  expect(await page.locator("html").getAttribute("data-out")).toBeNull();
  await readyCard(page).getByRole("button", { name: "링크로 공유" }).click();
  expect(await sentPlaces(page)).toEqual({ keys: SAVED, name: "대련 여행" });
  expect(await returnNote(page)).toBeNull();

  // 이제 로그인을 다시 묻지 않는다.
  await page.reload();
  await expect(readyCard(page)).toHaveCount(0);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await sentPlaces(page);
  await expect(askCard(page)).toHaveCount(0);
});

test("closing the phone share sheet after logging in keeps the ready card open", async ({ page, context, isMobile }) => {
  test.skip(!isMobile, "공유창은 폰에서만 연다");
  await createFakeAccount({ signedIn: true }).attach(context);
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await askCard(page).getByRole("link", { name: "카카오 로그인" }).click();
  await page.goto("/list?login=ok");
  await expect(readyCard(page).getByRole("button", { name: "링크로 공유" })).toBeVisible();
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async () => {
        document.documentElement.dataset.sheet = "closed";
        throw new DOMException("closed", "AbortError");
      },
    });
  });
  await readyCard(page).getByRole("button", { name: "링크로 공유" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-sheet", "closed");
  // 닫은 것을 보낸 것으로 보지 않는다. 창이 그대로 있어 다시 누를 수 있고, 복사도 하지 않는다.
  await expect(readyCard(page).getByRole("button", { name: "링크로 공유" })).toBeVisible();
  expect(await page.locator("html").getAttribute("data-out")).toBeNull();
  await expect(readyCard(page).getByLabel("공유 주소")).toHaveCount(0);
});

test("before logging in the account card comes after the places, and goes back on top once logged in", async ({ page, context }) => {
  await createFakeAccount({ signedIn: true }).attach(context);
  await openList(page);
  const card = page.getByRole("region", { name: "계정" });
  const place = page.getByRole("link", { name: /外滩/ }).filter({ visible: true });
  const cardIsBelow = async () => (await card.boundingBox())!.y > (await place.boundingBox())!.y;
  await expect(card).toContainText("로그인하고 리스트 저장하기");
  expect(await cardIsBelow()).toBe(true);
  // 이름 칸과 공유 버튼이 로그인 칸보다 먼저 보인다.
  expect((await page.getByLabel("리스트 이름").boundingBox())!.y).toBeLessThan((await card.boundingBox())!.y);

  await page.evaluate(() => {
    window.localStorage.setItem("gaodelink:account:v1", '{"owner":"tester","provider":"kakao","version":0,"base":null}');
    window.dispatchEvent(new Event("gaodelink:account"));
  });
  await expect(card).toContainText("카카오로 로그인했어요");
  expect(await cardIsBelow()).toBe(false);
});

test("a login that ran out can be tried again without losing the share", async ({ page, context }) => {
  await createFakeAccount({ signedIn: true }).attach(context);
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await askCard(page).getByRole("link", { name: "카카오 로그인" }).click();
  await page.goto("/list?login=expired");
  await page.getByRole("dialog", { name: "한 번만 다시 로그인해 주세요" }).getByRole("link", { name: "카카오 로그인" }).click();
  await expect(page).toHaveTitle("카카오 로그인 화면");
  await page.goto("/list?login=ok");
  await expect(readyCard(page).getByRole("button", { name: "링크로 공유" })).toBeVisible();
});

test("places already in the account are not sent along unnoticed", async ({ page, context }) => {
  const account = createFakeAccount({
    signedIn: true,
    list: { name: "예전 여행", keys: ["dalian/heytea"], version: 3 },
  });
  await account.attach(context);
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await askCard(page).getByRole("link", { name: "카카오 로그인" }).click();
  await page.goto("/list?login=ok");
  await expect(readyCard(page).getByRole("button", { name: "지금 리스트 3곳 보내기" })).toBeVisible();
  await readyCard(page).getByRole("button", { name: "아까 고른 2곳 보내기" }).click();
  expect(await sentPlaces(page)).toEqual({ keys: SAVED, name: "대련 여행" });
});

test("cancelling the login keeps the list and forgets the share", async ({ page, context }) => {
  await createFakeAccount().attach(context);
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await askCard(page).getByRole("link", { name: "카카오 로그인" }).click();
  await expect(page).toHaveTitle("카카오 로그인 화면");
  await page.goto("/list?login=cancel");
  await expect(page.getByRole("status")).toHaveText("로그인을 취소했어요.");
  await expect(page.getByRole("heading", { name: /내 리스트\s*2곳/ })).toBeVisible();
  expect(await returnNote(page)).toBeNull();
});

test("inside another app, the list can be carried over to the real browser", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    baseURL,
    userAgent: "Mozilla/5.0 (Linux; Android 15; Pixel 9; wv) AppleWebKit/537.36 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0",
  });
  await createFakeAccount().attach(context);
  const page = await context.newPage();
  await openList(page);
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await askCard(page).getByRole("button", { name: "크롬이나 사파리에서 이어서 하기" }).click();
  await expect(askCard(page).getByRole("button", { name: "주소를 복사했어요" })).toBeVisible();
  expect(await sentPlaces(page)).toEqual({ keys: SAVED, name: "대련 여행" });
  await context.close();
});

test("received links and saving stay open to everyone", async ({ page, context }) => {
  const account = createFakeAccount();
  await account.attach(context);
  await page.goto("/list?p=dalian/xi-ding");
  await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
  await expect(page.getByRole("button", { name: "모두 담았어요" })).toBeDisabled();
  await page.goto("/dalian/place/heytea");
  await page.getByRole("button", { name: "헤이티 내 리스트에 담기" }).click();
  await page.goto("/list");
  await expect(page.getByRole("heading", { name: /내 리스트\s*2곳/ })).toBeVisible();
  expect(account.calls).toEqual([]);
});
