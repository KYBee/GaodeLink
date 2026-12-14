import { expect, test } from "@playwright/test";

test("the guide has Amap download buttons for Android and iPhone", async ({ page }) => {
  await page.goto("/guide");
  await expect(page.getByRole("link", { name: "안드로이드: 구글 플레이에서 받기" })).toHaveAttribute(
    "href",
    "https://play.google.com/store/apps/details?id=com.autonavi.minimap"
  );
  await expect(page.getByRole("link", { name: "아이폰: 앱스토어에서 받기" })).toHaveAttribute(
    "href",
    "https://apps.apple.com/app/id461703208"
  );
});

test("the header links to the emergency Chinese phrases on phone and PC", async ({ page, isMobile }) => {
  for (const path of ["/", "/dalian", "/guide"]) {
    await page.goto(path);
    const link = isMobile
      ? page.getByRole("navigation", { name: "사이트 이동" }).getByRole("link", { name: "급할 때 쓰는 중국어" })
      : page.getByRole("navigation", { name: "사이트 이동" }).getByRole("link", { name: "급할 때 중국어" });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute("href", "/phrases");
  }
  await page.goto("/dalian");
  const link = isMobile
    ? page.getByRole("navigation", { name: "사이트 이동" }).getByRole("link", { name: "급할 때 쓰는 중국어" })
    : page.getByRole("navigation", { name: "사이트 이동" }).getByRole("link", { name: "급할 때 중국어" });
  await link.click();
  await expect(page).toHaveURL(/\/phrases$/);
});
