import { expect, test, type TestInfo } from "@playwright/test";

/** 로그인을 끈 빌드는 로그인 없는 공유를 켠 채로 만든다(playwright.config.ts). 로그인을 켠 빌드는 아직 로그인을 받는다. */
const shareNeedsNoLogin = (testInfo: TestInfo) => testInfo.project.name.startsWith("login-off");

test("a place saved from the list shows up in my list and survives a reload", async ({ page }) => {
  await page.goto("/dalian/food");
  await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에 담기" }).click();
  await expect(page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("link", { name: /내 리스트\s*1/ })).toBeVisible();

  await page.goto("/list");
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /喜鼎.*시딩/ })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("link", { name: /喜鼎.*시딩/ })).toBeVisible();
});

test("the map opens straight from a list card without visiting the detail page", async ({ page, context, baseURL, isMobile }) => {
  test.skip(isMobile, "Android phones hand off to the app; covered in amap-links");
  // Stop the external request at the browser boundary while keeping the outgoing URL.
  await context.route((url) => url.origin !== baseURL, (route) =>
    route.fulfill({ contentType: "text/html", body: "<title>Map destination</title>" })
  );
  await page.goto("/dalian/food");
  const card = page.locator("article").filter({ hasText: "시딩" });
  await card.getByRole("button", { name: "지도 열기", exact: true }).click();
  // PC에서는 폰으로 넘기는 QR 창이 먼저 뜬다.
  const dialog = page.getByRole("dialog", { name: "폰으로 열기" });
  await expect(dialog).toBeVisible();
  const phoneUrl = new URL((await dialog.getByRole("img", { name: "폰으로 열기 QR 코드" }).getAttribute("data-qr-url")) ?? "");
  expect(phoneUrl.origin + phoneUrl.pathname).toBe("https://uri.amap.com/search");
  expect(phoneUrl.searchParams.get("callnative")).toBe("1");
  expect(phoneUrl.searchParams.get("keyword")).toBe("喜鼎 星海湾壹号店");
  const [popup] = await Promise.all([
    page.waitForEvent("popup"),
    dialog.getByRole("button", { name: "이 PC에서 웹으로 열기", exact: true }).click(),
  ]);
  await popup.waitForLoadState("domcontentloaded");
  const url = new URL(popup.url());
  expect(url.origin).toBe("https://uri.amap.com");
  expect(url.searchParams.get("keyword")).toBe("喜鼎 星海湾壹号店");
  expect(url.searchParams.get("city")).toBe("210200");
  expect(url.searchParams.get("callnative")).toBe("0");
  await expect(page).toHaveURL(/\/dalian\/food$/);
});

test("removing a place empties my list", async ({ page }) => {
  await page.goto("/dalian/place/xi-ding");
  await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에 담기" }).click();
  await page.goto("/list");
  await page.getByRole("button", { name: "시딩(성해만 1호점) 내 리스트에서 빼기" }).click();
  await expect(page.getByText("아직 담은 장소가 없어요")).toBeVisible();
});

test("a shared link shows the sender's places and lets the receiver keep them", async ({ page }) => {
  await page.goto("/list?p=dalian/xi-ding,shanghai/shanghai-the-bund,nowhere/nothing");
  await expect(page.getByRole("heading", { name: /공유받은 리스트\s*2곳/ })).toBeVisible();
  await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
  await expect(page.getByRole("button", { name: "모두 담았어요" })).toBeDisabled();

  await page.getByRole("button", { name: "내 리스트 보기" }).click();
  await expect(page.getByRole("heading", { name: /내 리스트\s*2곳/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /外滩/ })).toBeVisible();
});

test("a named link shows the name as plain text and brings it along when kept", async ({ page }) => {
  const name = "<b>대련</b> 3박 4일";
  await page.goto(`/list?p=dalian/xi-ding&n=${encodeURIComponent(name)}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${name} 1곳`);
  await expect(page.getByText("공유받은 리스트", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
  await page.getByRole("button", { name: "내 리스트 보기" }).click();
  await expect(page.getByRole("heading", { name: /내 리스트\s*1곳/ })).toBeVisible();
  await expect(page.getByLabel("리스트 이름")).toHaveValue(name);
});

test("a received name does not replace the name I already gave my list", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("gaodelink:mylist:v1", '["dalian/heytea"]');
    window.localStorage.setItem("gaodelink:mylist:name:v1", "내 여행");
  });
  await page.goto(`/list?p=dalian/xi-ding&n=${encodeURIComponent("친구 여행")}`);
  await page.getByRole("button", { name: "내 리스트에 모두 담기" }).click();
  await page.getByRole("button", { name: "내 리스트 보기" }).click();
  await expect(page.getByRole("heading", { name: /내 리스트\s*2곳/ })).toBeVisible();
  await expect(page.getByLabel("리스트 이름")).toHaveValue("내 여행");
});

test("map buttons look the same whether or not a place has branches", async ({ page }) => {
  await page.goto("/list?p=dalian/heytea,shanghai/shanghai-the-bund");
  const chain = page.getByRole("button", { name: "지도 열기 (지도에서 지점 선택)", exact: true });
  const single = page.getByRole("button", { name: "지도 열기", exact: true });
  await expect(chain).toBeVisible();
  await expect(page.getByText("지점 여러 곳", { exact: true }).filter({ visible: true })).toHaveCount(1);
  const [a, b] = [await chain.boundingBox(), await single.boundingBox()];
  expect(Math.abs(a!.width - b!.width)).toBeLessThan(1);
  expect(Math.abs(a!.height - b!.height)).toBeLessThan(1);
});

test.describe("sharing my list", () => {
  test.beforeEach(async ({ page }) => {
    // 이름 기능이 생기기 전에 저장된 목록에서 시작한다.
    await page.addInitScript(() => {
      window.localStorage.setItem("gaodelink:mylist:v1", '["dalian/xi-ding","shanghai/shanghai-the-bund"]');
      // 공유는 로그인한 사람만 한다. 로그인을 끈 빌드에서는 이 값이 있어도 아무 일이 없다.
      window.localStorage.setItem("gaodelink:account:v1", '{"owner":"tester","provider":"kakao","version":0,"base":null}');
    });
  });

  test("the name I type survives a reload", async ({ page }) => {
    await page.goto("/list");
    const input = page.getByLabel("리스트 이름");
    await input.pressSequentially("대련 3박 4일");
    await expect(input).toHaveValue("대련 3박 4일");
    await page.reload();
    await expect(input).toHaveValue("대련 3박 4일");
  });

  test("a phone opens the system share sheet with the named link", async ({ page, isMobile }) => {
    test.skip(!isMobile, "공유창은 폰에서만 연다");
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (data: ShareData) => {
          document.documentElement.dataset.shared = JSON.stringify(data);
        },
      });
    });
    await page.goto("/list");
    await page.getByLabel("리스트 이름").fill("대련 여행");
    await page.getByRole("button", { name: "링크로 공유" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-shared", /대련 여행/);
    const shared = JSON.parse((await page.locator("html").getAttribute("data-shared")) ?? "{}");
    expect(shared.text).toBe("대련 여행 (2곳)");
    const url = new URL(shared.url);
    expect(url.pathname).toBe("/list");
    expect(url.searchParams.get("p")).toBe("dalian/xi-ding,shanghai/shanghai-the-bund");
    expect(url.searchParams.get("n")).toBe("대련 여행");
    await expect(page.getByRole("button", { name: "링크로 공유" })).toBeVisible();
  });

  test("the address given to the share sheet opens with the name intact on another phone", async ({ page, browser, isMobile }) => {
    test.skip(!isMobile, "공유창은 폰에서만 연다");
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", {
        configurable: true,
        value: async (data: ShareData) => {
          document.documentElement.dataset.shared = data.url ?? "";
        },
      });
    });
    const name = "대련 3박 & 먹거리 🥟 #1 100%+";
    await page.goto("/list");
    await page.getByLabel("리스트 이름").fill(name);
    await page.getByRole("button", { name: "링크로 공유" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-shared", /^http/);
    const address = (await page.locator("html").getAttribute("data-shared")) ?? "";
    // 메신저가 주소로 알아보도록 빈칸이나 한글이 그대로 들어가지 않아야 한다.
    expect(address).toMatch(/^[\x21-\x7e]+$/);

    // 저장된 것이 없는 새 브라우저에서 받은 주소를 연다.
    const receiver = await browser.newContext();
    const received = await receiver.newPage();
    await received.goto(address);
    await expect(received.getByRole("heading", { level: 1 })).toHaveText(`${name} 2곳`);
    await receiver.close();
  });

  // AbortError: 공유창을 닫음, InvalidStateError: 공유창이 이미 떠 있음
  for (const reason of ["AbortError", "InvalidStateError"]) {
    test(`closing the share sheet neither copies nor shows an error or success (${reason})`, async ({ page, isMobile }) => {
      test.skip(!isMobile, "공유창은 폰에서만 연다");
      await page.addInitScript((errorName) => {
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: async () => {
            document.documentElement.dataset.shared = "opened";
            throw new DOMException("closed", errorName);
          },
        });
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async () => {
              document.documentElement.dataset.copied = "yes";
            },
          },
        });
      }, reason);
      await page.goto("/list");
      await page.getByRole("button", { name: "링크로 공유" }).click();
      await expect(page.locator("html")).toHaveAttribute("data-shared", "opened");
      await expect(page.getByRole("button", { name: "링크로 공유" })).toBeVisible();
      await expect(page.getByRole("button", { name: "링크 복사됨" })).toHaveCount(0);
      await expect(page.getByLabel("공유 주소")).toHaveCount(0);
      expect(await page.locator("html").getAttribute("data-copied")).toBeNull();
    });
  }

  test("without a share sheet the link is copied", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    });
    await page.goto("/list");
    await page.getByRole("button", { name: "링크로 공유" }).click();
    await expect(page.getByRole("button", { name: "링크 복사됨" })).toBeVisible();
    const url = new URL(await page.evaluate(() => navigator.clipboard.readText()));
    expect(url.searchParams.get("p")).toBe("dalian/xi-ding,shanghai/shanghai-the-bund");
    expect(url.searchParams.has("n")).toBe(false);
  });

  test("when copying fails the address is shown for copying by hand", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new DOMException("denied", "NotAllowedError")) },
      });
      // 앱 안 브라우저처럼 옛 복사 방식도 막힌 경우
      document.execCommand = () => false;
    });
    await page.goto("/list");
    await page.getByLabel("리스트 이름").fill("대련 여행");
    await page.getByRole("button", { name: "링크로 공유" }).click();
    await expect(page.getByText("링크를 복사하지 못했어요. 아래 주소를 직접 복사해 주세요.")).toBeVisible();
    const url = new URL(await page.getByLabel("공유 주소").inputValue());
    expect(url.searchParams.get("p")).toBe("dalian/xi-ding,shanghai/shanghai-the-bund");
    expect(url.searchParams.get("n")).toBe("대련 여행");
  });
});

test.describe("sharing my list without logging in", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem("gaodelink:mylist:v1", '["dalian/xi-ding","shanghai/shanghai-the-bund"]');
      window.localStorage.setItem("gaodelink:mylist:name:v1", "대련 여행");
      // 폰 공유창이든 PC 복사든, 밖으로 나간 주소를 html 의 data-out 에 적는다.
      const out = (url: string) => {
        document.documentElement.dataset.out = url;
      };
      Object.defineProperty(navigator, "share", { configurable: true, value: async (data: ShareData) => out(data.url ?? "") });
      Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => out(text) } });
    });
  });

  test("'링크로 공유' hands over the long link at once, or asks to log in before the switch", async ({ page, browser }, testInfo) => {
    await page.goto("/list");
    await page.getByRole("button", { name: "링크로 공유" }).click();
    if (!shareNeedsNoLogin(testInfo)) {
      await expect(page.getByRole("dialog", { name: "로그인하고 링크로 공유하기" })).toBeVisible();
      expect(await page.locator("html").getAttribute("data-out")).toBeNull();
      return;
    }
    await expect(page.locator("html")).toHaveAttribute("data-out", /^http/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const address = (await page.locator("html").getAttribute("data-out")) ?? "";
    const url = new URL(address);
    expect(url.pathname).toBe("/list");
    expect(url.searchParams.get("p")).toBe("dalian/xi-ding,shanghai/shanghai-the-bund");
    expect(url.searchParams.get("n")).toBe("대련 여행");

    // 저장된 것이 없는 새 브라우저에서 받은 주소를 연다.
    const receiver = await browser.newContext();
    const received = await receiver.newPage();
    await received.goto(address);
    await expect(received.getByRole("heading", { level: 1 })).toHaveText("대련 여행 2곳");
    await expect(received.getByRole("button", { name: "내 리스트에 모두 담기" })).toBeVisible();
    await receiver.close();
  });
});

test("on a phone the open-map button stays pinned to the bottom of the place page", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "pinned bar is a phone-only layout");
  await page.goto("/shanghai/place/shanghai-the-bund");
  const button = page.getByRole("button", { name: "지도 열기", exact: true });
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport && box.y + box.height > viewport.height - 120).toBeTruthy();
  await page.mouse.wheel(0, 2000);
  await expect(button).toBeInViewport();
});

test("the guide explains which Amap button to press, with the Chinese label next to its meaning", async ({ page, request }) => {
  await page.goto("/guide");
  await expect(page.getByRole("heading", { level: 1, name: /고덕지도 사용법/ })).toBeVisible();
  const row = page.getByRole("row", { name: /^路线/ });
  await expect(row).toContainText("길찾기");
  const sources = await page.locator("article img").evaluateAll((els) => els.map((el) => el.getAttribute("src") ?? ""));
  expect(sources.length).toBe(5);
  for (const src of sources) {
    expect((await request.get(src)).ok(), src).toBeTruthy();
  }
});

test("the show screen puts the Chinese name up large on a white card, whatever the theme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dalian/place/heytea");
  await page.getByRole("link", { name: "보여주기" }).click();
  await expect(page).toHaveURL(/\/show\?zh=/);
  const name = page.getByText("喜茶", { exact: true });
  await expect(name).toBeVisible();
  expect(await page.locator("main").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
});

test("night mode follows the phone setting and the header button overrides and remembers it", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/dalian/food");
  const ink = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim());
  expect(await ink()).toBe("#f3ece2");
  await page.getByRole("button", { name: /밝은 화면으로 바꾸기 \(지금: 어두운 화면\)/ }).click();
  expect(await ink()).toBe("#1f1a17");
  await page.reload();
  expect(await ink()).toBe("#1f1a17");
  await expect(page.getByRole("button", { name: /어두운 화면으로 바꾸기 \(지금: 밝은 화면\)/ })).toBeVisible();
});

test("a received list draws without a React error, and its bookmark icons are full size on a phone", async ({ page, isMobile }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  await page.goto("/list?p=dalian/xi-ding,shanghai/shanghai-the-bund");
  await expect(page.getByRole("heading", { name: /공유받은 리스트\s*2곳/ })).toBeVisible();
  expect(errors).toEqual([]);
  test.skip(!isMobile, "글자 없는 책갈피 버튼은 폰 화면에만 있다");
  const icon = page.getByRole("button", { name: "와이탄(번드) 내 리스트에 담기" }).filter({ visible: true }).locator("svg");
  const box = await icon.boundingBox();
  expect(box!.width).toBeGreaterThanOrEqual(18);
});

test("a received list says when some of the places could not be found", async ({ page }) => {
  await page.goto("/list?p=shanghai/shanghai-the-bund,dalian/deleted-999");
  await expect(page.getByRole("heading", { name: /공유받은 리스트\s*1곳/ })).toBeVisible();
  await expect(page.getByText("보낸 리스트의 1곳은 찾지 못했어요. 장소가 바뀌었거나 링크가 잘렸을 수 있어요.")).toBeVisible();
});

test("a full list does not claim a place was saved", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(Array.from({ length: 100 }, (_, i) => `shanghai/fake-${i}`))));
  await page.goto("/shanghai/place/shanghai-the-bund");
  await page.getByRole("button", { name: "와이탄(번드) 내 리스트에 담기" }).first().click();
  await expect(page.getByRole("status")).toHaveText(/100곳까지 담을 수 있어요/);
  expect(await page.evaluate(() => localStorage.getItem("gaodelink:mylist:v1"))).not.toContain("shanghai-the-bund");
});

test("closing the show screen goes back to the place it was opened from", async ({ page }) => {
  await page.goto("/shanghai");
  await page.goto("/shanghai/place/shanghai-yu-garden");
  await page.getByRole("link", { name: "보여주기" }).click();
  await expect(page).toHaveURL(/\/show\?/);
  await page.getByRole("button", { name: "닫기" }).click();
  await expect(page).toHaveURL(/\/shanghai\/place\/shanghai-yu-garden$/);
});
