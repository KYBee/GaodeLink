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

test("the header links to the card news on phones and PCs", async ({ page }) => {
  const menu = page.getByRole("navigation", { name: "사이트 이동" });
  for (const path of ["/", "/dalian", "/phrases"]) {
    await page.goto(path);
    await expect(menu.getByRole("link", { name: "카드뉴스", exact: true })).toBeVisible();
  }
  await menu.getByRole("link", { name: "카드뉴스", exact: true }).click();
  await expect(page).toHaveURL(/\/cardnews\/?$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("카드뉴스");
});

test("the phone header keeps its buttons on one line at narrow widths", async ({ page, isMobile }) => {
  test.skip(!isMobile, "폰 머리말만 본다");
  const menu = page.getByRole("navigation", { name: "사이트 이동" });
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 800 });
    // 로고가 있는 화면과 '뒤로' 글자가 가장 긴 화면(도시 고르기).
    for (const [path, first] of [["/", "고덕링크"], ["/dalian", "도시 고르기"]]) {
      await page.goto(path);
      const firstBox = await menu.getByRole("link", { name: first, exact: true }).first().boundingBox();
      const listBox = await menu.getByRole("link", { name: "내 리스트" }).boundingBox();
      expect(firstBox!.height, `${path} ${width}px`).toBeLessThanOrEqual(45);
      expect(Math.abs(firstBox!.y + firstBox!.height / 2 - (listBox!.y + listBox!.height / 2)), `${path} ${width}px`).toBeLessThan(4);
      expect(listBox!.x + listBox!.width, `${path} ${width}px`).toBeLessThanOrEqual(width);
      for (const name of ["블로그", "카드뉴스"]) {
        const box = await menu.getByRole("link", { name, exact: true }).boundingBox();
        expect(box!.height).toBeGreaterThanOrEqual(44);
        expect(box!.y).toBeGreaterThan(listBox!.y);
      }
    }
  }
});
