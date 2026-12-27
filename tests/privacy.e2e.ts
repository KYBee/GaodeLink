import { expect, test, type Page } from "@playwright/test";

// 이 빌드는 새 처리방침 시행일을 2099-01-01 로 넣었다(playwright.config.ts). 시계를 옮겨 시행 전후를 본다.
const V2_DAY = "2099년 1월 1일";
const V1_ONLY = "리스트를 공유하는 링크를 만들려면 로그인해야 합니다";
const V2_ONLY = "로그인하지 않아도 리스트를 공유하는 링크를 만들 수 있습니다";

/** 화면을 다시 그리다 React가 HTML과 어긋났다고 하면 잡는다(#418). */
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  return errors;
}

test("the privacy page is reachable from the home page and the login sheet, and has no blanks left", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "개인정보 처리방침" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "개인정보 처리방침" })).toBeVisible();
  await expect(page.getByText("초안입니다.")).toHaveCount(0);
  await expect(page.getByText(/이 방침은 \d{4}년 \d{1,2}월 \d{1,2}일부터 적용합니다/)).toBeVisible();
  await expect(page.locator("article")).not.toContainText("[");
  await expect(page.getByText("개인정보 보호책임자: 시험운영자")).toBeVisible();
  await expect(page.getByText("연락처: 시험연락처")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  // 폰에서 표가 옆으로 넘치지 않는다.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.goto("/list");
  await page.getByRole("region", { name: "계정" }).getByRole("button").click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "개인정보 처리방침" })).toHaveAttribute("href", "/privacy");
});

test("before the new policy starts, the current policy shows with a notice and the new text can be read", async ({ page }) => {
  const errors = collectErrors(page);
  await page.clock.setFixedTime(new Date("2098-12-31T23:59:59+09:00"));
  await page.goto("/privacy");
  const notice = page.getByRole("region", { name: `바뀌는 내용 (${V2_DAY}부터)` });
  await expect(notice).toBeVisible();
  await expect(notice).toContainText("Google LLC");
  await expect(page.getByText(V1_ONLY)).toBeVisible();
  await expect(page.getByText("이 방침은 2026년 12월 23일부터 적용합니다.")).toBeVisible();
  await expect(page.getByRole("cell", { name: /^Google LLC/ })).toHaveCount(0);

  await notice.getByRole("link", { name: "바뀐 뒤의 방침 전문 보기" }).click();
  await expect(page).toHaveURL(/\/privacy#v2$/);
  await expect(page.getByText(`${V2_DAY}부터 적용하는 새 방침입니다.`)).toBeVisible();
  await expect(page.getByText(V2_ONLY).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: /^Google LLC/ })).toBeVisible();
  await expect(page.getByText(`이 방침은 ${V2_DAY}부터 적용합니다.`)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.getByRole("link", { name: "지금 적용 중인 방침 보기" }).click();
  await expect(notice).toBeVisible();
  await expect(page.getByText(V1_ONLY)).toBeVisible();
  expect(errors).toEqual([]);
});

test("from Korean midnight on the start day, the new policy shows without a redeploy", async ({ page }) => {
  const errors = collectErrors(page);
  // HTML은 2099년 전에 빌드해서 예고를 담고 있다. 브라우저가 날짜를 보고 새 방침으로 바꾼다.
  await page.clock.setFixedTime(new Date("2099-01-01T00:00:00+09:00"));
  await page.goto("/privacy");
  await expect(page.getByText(`이 방침은 ${V2_DAY}부터 적용합니다.`)).toBeVisible();
  await expect(page.getByRole("region", { name: /바뀌는 내용/ })).toHaveCount(0);
  await expect(page.getByText(V1_ONLY)).toHaveCount(0);
  await expect(page.getByText(V2_ONLY).first()).toBeVisible();
  await expect(page.getByText(/짧은 공유 링크는 1년 동안 아무도 열지 않으면 지웁니다/)).toBeVisible();
  await expect(page.getByText(/로그인하지 않고 분석도 허용하지 않으면 쿠키를 만들지 않습니다/)).toBeVisible();
  await expect(page.locator("#analytics-settings")).toBeVisible();
  await expect(page.getByRole("cell", { name: "이용자의 동의(개인정보 보호법 제28조의8 제1항 제1호)" })).toBeVisible();
  await expect(page.getByText("개인정보 보호책임자: 시험운영자")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  expect(errors).toEqual([]);
});
