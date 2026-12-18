import { expect, test } from "@playwright/test";

test("city cards lead to place details before showing the linked review", async ({ page }) => {
  await page.goto("/shanghai");
  await page.getByRole("link", { name: /^맛집/ }).click();
  await expect(page).toHaveURL(/\/shanghai\/food\/?$/);

  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: /예상하이/ }) });
  await expect(card).toBeVisible();
  await expect(page.getByRole("article").getByRole("link", { name: /가 본 후기/ })).toHaveCount(0);
  await expect(card.getByRole("button", { name: /지도 열기/ })).toBeVisible();
  const save = card.getByRole("button", { name: /예상하이.*내 리스트에 담기/ });
  await save.click();
  await expect(card.getByRole("button", { name: /예상하이.*내 리스트에서 빼기/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/\/shanghai\/food\/?$/);

  // 카드 안쪽 여백도 장소 상세로 연결된다. 지도/담기와는 분리돼 있다.
  await card.click({ position: { x: 9, y: 9 } });
  await expect(page).toHaveURL(/\/shanghai\/place\/shanghai-ye-shanghai\/?$/);
  const reviews = page.getByRole("region", { name: "가 본 후기" });
  await expect(reviews).toBeVisible();
  await reviews.getByRole("link", { name: /예상하이/ }).click();
  await expect(page).toHaveURL(/\/blog\/shanghai-ye-shanghai\/?$/);
});

test("place detail lists its posts and links to them", async ({ page }) => {
  await page.goto("/harbin/place/laochujia-dongbei-cuisine/");
  const section = page.getByRole("region", { name: "가 본 후기" });
  await expect(section).toBeVisible();
  await section.getByRole("link").first().click();
  await expect(page).toHaveURL(/\/blog\/harbin-laochujia/);
});

test("a place without posts has no review section", async ({ page }) => {
  await page.goto("/shanghai/place/shanghai-the-bund/");
  await expect(page.getByRole("region", { name: "가 본 후기" })).toHaveCount(0);
});

test("inside a post, the place card does not link back to the same post", async ({ page }) => {
  await page.goto("/blog/harbin-laochujia");
  await expect(page.getByRole("link", { name: /가 본 후기 읽기/ })).toHaveCount(0);
});
