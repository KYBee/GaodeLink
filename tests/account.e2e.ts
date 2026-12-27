import { expect, test, type Page } from "@playwright/test";
import { createFakeAccount } from "./fixtures/fakeAccount";

const panel = (page: Page) => page.getByRole("region", { name: "계정" });
const loginSheet = (page: Page) => page.getByRole("dialog", { name: "로그인하고 리스트 저장하기" });
const signUpSheet = (page: Page) => page.getByRole("dialog", { name: "고덕링크에 처음 오셨네요" });
const accountSheet = (page: Page) => page.getByRole("dialog", { name: "내 계정" });
const openPanel = (page: Page) => panel(page).getByRole("button").first().click();

async function saveOnThisDevice(page: Page, keys: string[]) {
  await page.goto("/list");
  await page.evaluate((value) => window.localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(value)), keys);
}

test("a visitor who never logged in does not call the account server", async ({ page, context }) => {
  const account = createFakeAccount();
  await account.attach(context);
  for (const path of ["/", "/dalian", "/dalian/place/heytea", "/list", "/list?p=dalian/xi-ding"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
  }
  expect(account.calls).toEqual([]);
});

test("my list offers Kakao only, and a received list offers nothing", async ({ page, context }) => {
  const account = createFakeAccount();
  await account.attach(context);
  await page.goto("/list?p=dalian/xi-ding");
  await expect(page.getByRole("heading", { name: /공유받은 리스트/ })).toBeVisible();
  await expect(panel(page)).toHaveCount(0);

  await page.goto("/list");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await openPanel(page);
  await expect(loginSheet(page)).not.toContainText(/구글|Google/);
  await loginSheet(page).getByRole("button", { name: "다음에 할게요" }).click();
  await expect(loginSheet(page)).toHaveCount(0);
  await openPanel(page);
  await page.keyboard.press("Escape");
  await expect(loginSheet(page)).toHaveCount(0);

  await openPanel(page);
  const button = loginSheet(page).getByRole("link", { name: "카카오 로그인" });
  // 공식 버튼 그림이 비율 그대로 보인다.
  const image = button.locator("img");
  await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
  const shape = await image.evaluate((el: HTMLImageElement) => ({
    file: el.naturalWidth / el.naturalHeight,
    screen: el.clientWidth / el.clientHeight,
  }));
  expect(Math.abs(shape.file - shape.screen)).toBeLessThan(0.2);
  await button.click();
  await expect(page).toHaveTitle("카카오 로그인 화면");
  expect(account.calls).toEqual(["GET /api/auth/kakao/start"]);
});

test("a newcomer joins only after ticking the age box", async ({ page, context }) => {
  const account = createFakeAccount();
  await account.attach(context);
  await saveOnThisDevice(page, ["dalian/xi-ding"]);
  await page.goto("/list?login=new");
  const card = signUpSheet(page);
  await expect(card).toBeVisible();
  // 마치기 전에 새로고침해도 이어진다.
  await page.reload();
  const join = card.getByRole("button", { name: "시작하기" });
  await expect(card.getByLabel("만 14세 이상이에요")).not.toBeChecked();
  await expect(join).toBeDisabled();
  await card.getByLabel("만 14세 이상이에요").check();
  await join.click();

  await expect(page.getByRole("status")).toHaveText("가입했어요. 이 기기에 담아 둔 1곳도 계정에 저장했어요.");
  await expect(card).toHaveCount(0);
  await expect(page).toHaveURL(/\/list$/);
  expect(account.list.keys).toEqual(["dalian/xi-ding"]);
  await expect(panel(page)).toContainText("카카오로 로그인했어요");
  await expect(panel(page)).toContainText("계정에 저장돼요. 다른 기기에서도 보여요.");
  await openPanel(page);
  await expect(accountSheet(page)).toContainText("문의용 번호: 11111111");
  await accountSheet(page).getByRole("button", { name: "닫기" }).click();
  await expect(accountSheet(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
});

test("saying no keeps the list and closes the question", async ({ page, context }) => {
  const account = createFakeAccount();
  await account.attach(context);
  await saveOnThisDevice(page, ["dalian/xi-ding"]);
  await page.goto("/list?login=new");
  await signUpSheet(page).getByRole("button", { name: "다음에 할게요" }).click();
  await expect(page.getByRole("status")).toHaveText("가입하지 않았어요. 리스트는 이 기기에 그대로 있어요.");
  await expect(page).toHaveURL(/\/list$/);
  await expect(panel(page)).toContainText("로그인하고 리스트 저장하기");
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
  expect(account.calls).toEqual(["POST /api/auth/signup/cancel"]);
});

test("a cancelled login says so once, and a failed one offers the button again", async ({ page, context }) => {
  await createFakeAccount().attach(context);
  await page.goto("/list?login=cancel");
  await expect(page.getByRole("status")).toHaveText("로그인을 취소했어요.");
  await page.reload();
  await expect(panel(page)).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("");
  for (const [result, title] of [
    ["expired", "한 번만 다시 로그인해 주세요"],
    ["error", "로그인하지 못했어요"],
  ]) {
    await page.goto(`/list?login=${result}`);
    const sheet = page.getByRole("dialog", { name: title });
    await expect(sheet.getByRole("link", { name: "카카오 로그인" })).toBeVisible();
    await page.reload();
    await expect(panel(page)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("logging out empties this device", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await saveOnThisDevice(page, ["dalian/xi-ding"]);
  await page.goto("/list?login=ok");
  await expect(page.getByRole("status")).toHaveText("로그인했어요. 이 기기에 담아 둔 1곳도 계정에 저장했어요.");
  await openPanel(page);
  await accountSheet(page).getByRole("button", { name: "로그아웃" }).click();
  await expect(accountSheet(page)).toContainText("다시 로그인하면 돌아와요.");
  expect(account.calls).not.toContain("POST /api/auth/logout");
  await accountSheet(page).getByRole("button", { name: "로그아웃하기" }).click();
  await expect(page.getByRole("status")).toHaveText("로그아웃했어요.");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByText("아직 담은 장소가 없어요")).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("gaodelink:account:v1"))).toBeNull();
  await expect(panel(page)).toContainText("로그인하고 리스트 저장하기");
});

test("a failed logout keeps everything and says so", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await saveOnThisDevice(page, ["dalian/xi-ding"]);
  await page.goto("/list?login=ok");
  await expect(panel(page)).toContainText("카카오로 로그인했어요");
  account.offline = true;
  await openPanel(page);
  await accountSheet(page).getByRole("button", { name: "로그아웃" }).click();
  await accountSheet(page).getByRole("button", { name: "로그아웃하기" }).click();
  await expect(accountSheet(page).getByRole("alert")).toContainText("로그아웃하지 못했어요");
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
});

test("leaving asks once more, waits for Kakao, and keeps the list on this device", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await saveOnThisDevice(page, ["dalian/xi-ding"]);
  await page.goto("/list?login=ok");
  await openPanel(page);
  await accountSheet(page).getByRole("button", { name: "탈퇴하기" }).click();
  await expect(accountSheet(page)).toContainText("계정에 저장된 리스트가 지워지고 되돌릴 수 없어요.");
  expect(account.calls).not.toContain("POST /api/account/delete");

  account.failWith["POST /api/account/delete"] = [502, "provider_failed"];
  await accountSheet(page).getByRole("button", { name: "탈퇴하고 지우기" }).click();
  await expect(accountSheet(page).getByRole("alert")).toContainText("아직 탈퇴되지 않았어요");

  account.failWith = {};
  await accountSheet(page).getByRole("button", { name: "탈퇴하고 지우기" }).click();
  await expect(page.getByRole("status")).toHaveText("탈퇴했어요. 이 기기에 있는 리스트는 그대로 남아 있어요.");
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
});

test("an ended login asks to log in again without touching the list", async ({ page, context }) => {
  const account = createFakeAccount({ signedIn: true });
  await account.attach(context);
  await saveOnThisDevice(page, ["dalian/xi-ding"]);
  await page.goto("/list?login=ok");
  await expect(panel(page)).toContainText("카카오로 로그인했어요");
  account.signedIn = false;
  await page.reload();
  await expect(panel(page)).toContainText("로그인이 끝났어요");
  await openPanel(page);
  await expect(loginSheet(page).getByRole("link", { name: "카카오 로그인" })).toBeVisible();
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
});
