import { expect, test } from "@playwright/test";

test("the privacy page is reachable from the home page and the login panel, and says it is a draft", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "개인정보 처리방침" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "개인정보 처리방침" })).toBeVisible();
  await expect(page.getByText("초안입니다.")).toBeVisible();
  await expect(page.getByText("개인정보 보호책임자: 시험운영자")).toBeVisible();
  await expect(page.getByText("연락처: 시험연락처")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  // 폰에서 표가 옆으로 넘치지 않는다.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.goto("/list");
  await expect(page.getByRole("region", { name: "계정" }).getByRole("link", { name: "개인정보 처리방침" })).toHaveAttribute(
    "href",
    "/privacy"
  );
});
