import { expect, test } from "@playwright/test";

test("tapping a Korean phrase shows the Chinese full screen and back closes it", async ({ page }) => {
  await page.goto("/phrases");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("급할 때 쓰는 중국어");
  await page.getByRole("button", { name: /고수 빼 주세요/ }).click();

  const screen = page.getByTestId("phrase-screen");
  await expect(screen).toBeVisible();
  await expect(page.getByTestId("phrase-zh")).toHaveText("不要香菜");
  await expect(screen).toContainText("부야오 샹차이");
  await expect(page).toHaveURL(/\/phrases\?p=no-coriander$/);

  await page.goBack();
  await expect(screen).toBeHidden();
  await expect(page).toHaveURL(/\/phrases$/);

  await page.getByRole("button", { name: /길 건너편에 내려 주세요/ }).click();
  await expect(page.getByTestId("phrase-zh")).toHaveText("请在马路对面停车");
  await page.getByRole("button", { name: "닫기" }).click();
  await expect(screen).toBeHidden();
});

test("a shared link opens the phrase directly and the close button returns to the list", async ({ page }) => {
  await page.goto("/phrases?p=not-spicy");
  await expect(page.getByTestId("phrase-zh")).toHaveText("不要辣");
  await page.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByTestId("phrase-screen")).toBeHidden();
  await expect(page).toHaveURL(/\/phrases$/);
  await expect(page.getByRole("button", { name: /너무 비싸요/ })).toBeVisible();
});

test("the coriander card news links to its phrase screen", async ({ page }) => {
  await page.goto("/cardnews/coriander");
  // 같은 버튼이 카드 위와 아래에 하나씩 있다.
  const links = page.getByRole("link", { name: "점원에게 보여 줄 화면 열기" });
  await expect(links).toHaveCount(2);
  await links.first().click();
  await expect(page.getByTestId("phrase-zh")).toHaveText("不要香菜");
});

test("the phrase screen says who to show it to and shows the Korean meaning under the Chinese", async ({ page }) => {
  await page.goto("/phrases?p=across-street");
  await expect(page.getByTestId("phrase-show-to")).toHaveText("기사님께 보여 주기");
  await expect(page.getByTestId("phrase-ko")).toHaveText("길 건너편에 내려 주세요");
  await page.goto("/phrases?p=discount");
  await expect(page.getByTestId("phrase-show-to")).toHaveText("점원에게 보여 주기");
});
