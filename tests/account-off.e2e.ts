import { expect, test } from "@playwright/test";

// 로그인을 공개하기 전의 빌드. 로그인에 관한 것이 보이지도, 움직이지도 않아야 한다.

test("nothing about logging in is shown or requested before release", async ({ page }) => {
  const apiCalls: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api")) apiCalls.push(request.url());
  });
  await page.addInitScript(() => {
    window.localStorage.setItem("gaodelink:mylist:v1", '["dalian/xi-ding"]');
    window.localStorage.setItem("gaodelink:account:v1", '{"owner":"a","provider":"kakao","version":1,"base":null}');
  });
  for (const path of ["/", "/dalian/food", "/list", "/list?login=new", "/list?login=ok"]) {
    await page.goto(path);
    await expect(page.getByRole("heading").first()).toBeVisible();
    // 장소 설명에도 "로그인", "가입"이라는 말이 있어서 글자 대신 계정 칸과 링크를 찾는다.
    // 처리방침 링크는 로그인과 상관없이 첫 화면에 있다.
    const login = '[href^="/api"], [aria-label="계정"], dialog.sheet';
    await expect(page.locator(login)).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
  expect(apiCalls).toEqual([]);
});

test("the privacy page is there even with login off", async ({ page, request }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "개인정보 처리방침" }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1, name: "개인정보 처리방침" })).toBeVisible();
  await expect(page.getByText("개인정보 보호책임자: 시험운영자")).toBeVisible();
  // 이 빌드에는 새 방침 시행일이 없어서 지금 방침만, 예고 없이 보인다.
  await expect(page.getByRole("region", { name: /바뀌는 내용/ })).toHaveCount(0);
  await expect(page.getByText("이 방침은 2026년 12월 23일부터 적용합니다.")).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  expect((await request.get("/privacy")).status()).toBe(200);
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/privacy");
});

test("sharing works without an account before release", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gaodelink:mylist:v1", '["dalian/xi-ding"]');
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data: ShareData) => {
        document.documentElement.dataset.shared = data.url ?? "";
      },
    });
  });
  await page.goto("/list");
  await page.getByRole("button", { name: "링크로 공유" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-shared", /\/list\?p=dalian%2Fxi-ding$/);
});
