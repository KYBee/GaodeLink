import { expect, test } from "@playwright/test";

test("the arrival card guide reads a booking screenshot inside the browser and fills each field", async ({ page, baseURL }) => {
  test.setTimeout(120_000);
  // 캡처는 서버로 가면 안 된다. 요청은 우리 사이트(또는 브라우저 안 blob:)에서 받아 오기만 하고, 올리기(POST 등)는 없어야 한다.
  const outside: string[] = [];
  page.on("request", (req) => {
    const url = req.url();
    const local = url.startsWith(baseURL ?? "") || url.startsWith("blob:") || url.startsWith("data:");
    if (!local || !["GET", "HEAD"].includes(req.method())) outside.push(`${req.method()} ${url}`);
  });

  // 캡처 속 날짜는 12월 20일과 24일이다. 화면은 오늘보다 앞선 날짜를 버리므로, 그날이 지나도 같은 결과가 나오게 브라우저 시계를 여행 전으로 고정한다.
  await page.clock.setFixedTime(new Date("2026-12-13T03:00:00Z"));
  await page.goto("/arrival-card");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("입국신고서");
  await expect(page.getByTestId("privacy-note")).toContainText("서버로 보내지 않아요");

  await page.getByLabel("예약 캡처 선택").setInputFiles("tests/fixtures/arrival-booking.png");
  await expect(page.getByRole("status")).toContainText("읽었어요", { timeout: 90_000 });

  await expect(page.getByLabel("가는 편명")).toHaveValue("KE893");
  await expect(page.getByLabel("오는 편명")).toHaveValue("KE894");
  await expect(page.getByLabel("입국일")).toHaveValue("2026-12-20");
  await expect(page.getByLabel("출국일")).toHaveValue("2026-12-24");
  await expect(page.getByLabel("목적지 도시(영어)")).toHaveValue("Shanghai");
  await expect(page.getByLabel("숙소 주소")).toHaveValue(/四川中路261号/);
  await expect(page.getByTestId("stay-days")).toContainText("체류 5일");
  // 아래 단계별 안내의 해당 칸 옆에 '내 값'으로 들어간다.
  await expect(page.getByTestId("my-value").filter({ hasText: "KE893" })).toBeVisible();

  await page.getByRole("button", { name: "지우기" }).click();
  await expect(page.getByLabel("가는 편명")).toHaveValue("");
  expect(outside).toEqual([]);
});

test("pasted booking text fills the fields without any screenshot", async ({ page }) => {
  await page.goto("/arrival-card");
  await page
    .getByLabel(/예약 문자·메일 글을 붙여 넣기/)
    .fill("Korean Air KE893 20 Dec 2026 ICN-PVG\nReturn KE894 24 Dec 2026\nAddress: No. 261 Sichuan Middle Road, Huangpu, Shanghai");
  await expect(page.getByLabel("가는 편명")).toHaveValue("KE893");
  await expect(page.getByLabel("숙소 주소")).toHaveValue("No. 261 Sichuan Middle Road, Huangpu, Shanghai");
  await expect(page.getByText("Shanghai Pudong International Airport", { exact: true })).toBeVisible();
});

test("home links to the arrival card guide", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "중국 입국신고서 작성 가이드" }).click();
  await expect(page).toHaveURL(/\/arrival-card$/);
});
