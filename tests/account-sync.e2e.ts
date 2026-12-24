import { expect, test, type Page } from "@playwright/test";
import { createFakeAccount } from "./fixtures/fakeAccount";

const panel = (page: Page) => page.getByRole("region", { name: "계정" });
const accountSheet = (page: Page) => page.getByRole("dialog", { name: "내 계정" });
const openPanel = (page: Page) => panel(page).getByRole("button").first().click();
const count = (page: Page, places: number) =>
  expect(page.getByRole("heading", { name: new RegExp(`내 리스트\\s*${places}곳`) })).toBeVisible();

async function start(page: Page, keys: string[], path = "/list?login=ok") {
  await page.goto("/list");
  await page.evaluate((value) => window.localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(value)), keys);
  await page.goto(path);
}

const many = (prefix: string, places: number) => Array.from({ length: places }, (_, i) => `dalian/${prefix}-${i}`);

test("two devices end up with the same list, and a removal travels", async ({ page, context, browser, baseURL }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await start(page, ["dalian/xi-ding", "shanghai/shanghai-the-bund"]);
  await count(page, 2);
  await expect(page.getByText("계정에 저장돼요. 다른 기기에서도 보여요.")).toBeVisible();

  const other = await browser.newContext({ baseURL });
  await account.attach(other);
  const pc = await other.newPage();
  await pc.goto("/list?login=ok");
  await count(pc, 2);
  await pc.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" }).click();
  await expect.poll(() => account.list.keys).toEqual(["shanghai/shanghai-the-bund"]);

  await page.reload();
  await count(page, 1);
  await expect(page.getByRole("link", { name: /外滩/ }).first()).toBeVisible();
  await other.close();
});

test("saving from a place page reaches the account a moment later", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await start(page, []);
  await expect(panel(page)).toContainText("카카오로 로그인했어요");
  await page.goto("/dalian/place/xi-ding");
  await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에 담기" }).click();
  await expect.poll(() => account.list.keys).toEqual(["dalian/xi-ding"]);
});

test("changes made while offline are kept and saved when the connection returns", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await start(page, ["dalian/xi-ding", "shanghai/shanghai-the-bund"]);
  await expect.poll(() => account.list.keys.length).toBe(2);
  account.offline = true;
  await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" }).click();
  await expect(panel(page)).toContainText("아직 계정과 맞추지 못했어요");
  await count(page, 1);
  expect(account.list.keys).toHaveLength(2);

  account.offline = false;
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(() => account.list.keys).toEqual(["shanghai/shanghai-the-bund"]);
  await expect(panel(page)).not.toContainText("아직 계정과 맞추지 못했어요");
});

test("a login that loses the connection picks up again after a reload", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true, offline: true });
  await account.attach(context);
  await start(page, ["dalian/xi-ding"]);
  await expect(page.getByRole("status")).toContainText("새로고침하면 다시 맞춰요");
  account.offline = false;
  await page.reload();
  await expect(page.getByRole("status")).toContainText("1곳도 계정에 저장했어요");
  await expect(page).toHaveURL(/\/list$/);
});

test("more than 100 places stops without losing either list", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true, list: { name: "", keys: many("server", 99), version: 1 } });
  await account.attach(context);
  await start(page, ["dalian/xi-ding", "shanghai/shanghai-the-bund"]);
  await expect(panel(page).getByRole("alert")).toContainText("합치면 101곳이에요.");
  await count(page, 2);
  expect(account.list.version).toBe(1);

  await panel(page).getByRole("button", { name: "계정 리스트만 쓰기" }).click();
  await expect(panel(page)).toContainText("이 기기에만 있던 곳은 사라져요.");
  await panel(page).getByRole("button", { name: "그만두기" }).click();
  await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" }).click();
  await expect.poll(() => account.list.keys.length).toBe(100);
  await expect(panel(page).getByRole("alert")).toHaveCount(0);
});

test("another account's list is not mixed in without asking", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await start(page, ["dalian/xi-ding"]);
  await expect.poll(() => account.list.keys.length).toBe(1);

  account.userId = "99999999-0000-0000-0000-000000000000";
  account.list = { name: "", keys: ["shanghai/shanghai-the-bund"], version: 5 };
  await page.goto("/list?login=ok");
  await expect(panel(page)).toContainText("이 기기에 다른 계정에서 쓰던 리스트가 있어요");
  expect(account.list.version).toBe(5);
  await panel(page).getByRole("button", { name: "계정 리스트만 보기" }).click();
  await expect(panel(page)).toContainText("카카오로 로그인했어요");
  await openPanel(page);
  await expect(accountSheet(page)).toContainText("문의용 번호: 99999999");
  await accountSheet(page).getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" })).toHaveCount(0);
  await count(page, 1);
});

test("logging out with unsaved changes asks first", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await start(page, ["dalian/xi-ding", "shanghai/shanghai-the-bund"]);
  await expect.poll(() => account.list.keys.length).toBe(2);
  account.failWith["PUT /api/list"] = [500, "server_error"];
  await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" }).click();
  await openPanel(page);
  await accountSheet(page).getByRole("button", { name: "로그아웃" }).click();
  await accountSheet(page).getByRole("button", { name: "로그아웃하기" }).click();
  await expect(accountSheet(page)).toContainText("저장하지 못한 변경은 사라져요.");
  await count(page, 1);
  await accountSheet(page).getByRole("button", { name: "그래도 로그아웃" }).click();
  await expect(page.getByText("아직 담은 장소가 없어요")).toBeVisible();
});
