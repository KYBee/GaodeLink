// 로그인 화면의 전후를 폰 크기로 찍는다. 가짜 응답만 쓰므로 카카오 계정도 서버도 필요 없다.
// 쓰는 법: node capture/capture.mjs  →  capture/out/before-*.jpg, after-*.jpg
import { mkdirSync } from "node:fs";
import { chromium, devices } from "@playwright/test";

const SITES = {
  before: process.env.BEFORE_URL ?? "https://gaodelink.pages.dev",
  after: process.env.AFTER_URL ?? "https://claude-kakao-login-n27p22-2.gaodelink.pages.dev",
};
const KEYS = ["dalian/xi-ding", "dalian/heytea", "shanghai/shanghai-the-bund"];
const OUT = "capture/out";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const failed = [];

async function shot(version, name, { path = "/list", signedIn = false, act }) {
  const context = await browser.newContext({ ...devices["Pixel 7"], deviceScaleFactor: 2, locale: "ko-KR", colorScheme: "light" });
  const state = { signedIn, list: { name: signedIn ? "대련 3박 4일" : "", keys: signedIn ? KEYS : [], version: signedIn ? 1 : 0 } };
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const call = `${request.method()} ${new URL(request.url()).pathname}`;
    const json = (body, status = 200) => route.fulfill({ status, json: body });
    if (call === "GET /api/me") {
      return json(state.signedIn ? { user: { id: "11111111-2222-3333-4444-555555555555", provider: "kakao" }, list: state.list } : { user: null });
    }
    if (call === "POST /api/auth/signup") state.signedIn = true;
    if (call === "PUT /api/list") {
      const body = request.postDataJSON();
      state.list = { name: body.name, keys: body.keys, version: state.list.version + 1 };
      return json({ version: state.list.version });
    }
    return json({ ok: true });
  });
  const page = await context.newPage();
  try {
    await page.goto(`${SITES[version]}/list`);
    await page.evaluate((keys) => {
      localStorage.setItem("gaodelink:mylist:v1", JSON.stringify(keys));
      localStorage.setItem("gaodelink:mylist:name:v1", "대련 3박 4일");
    }, KEYS);
    if (path.includes("then=share")) {
      await page.evaluate((keys) => {
        localStorage.setItem("gaodelink:login-return", JSON.stringify({ then: "share", keys, name: "대련 3박 4일", back: "", at: Date.now() }));
      }, KEYS);
    }
    await page.goto(SITES[version] + path.replace("&then=share", ""));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    await act?.[version]?.(page);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/${version}-${name}.jpg`, type: "jpeg", quality: 85 });
    console.log("ok", version, name);
  } catch (error) {
    failed.push(`${version} ${name}: ${String(error).split("\n")[0]}`);
  }
  await context.close();
}

const region = (page) => page.getByRole("region", { name: "계정" });
const dialog = (page) => page.getByRole("dialog");
const toPanel = async (page) => {
  await region(page).waitFor();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await region(page).scrollIntoViewIfNeeded();
};
const openRow = async (page) => {
  await region(page).getByRole("button").first().click();
  await dialog(page).waitFor();
};
const join = (label) => async (page) => {
  await page.getByLabel("만 14세 이상이에요").check();
  await page.getByRole("button", { name: label }).click();
  await page.getByText("가입했어요.").first().waitFor();
};

const SCREENS = {
  "1-list": {},
  "2-login": { act: { before: toPanel, after: openRow } },
  "3-signup": {
    path: "/list?login=new",
    act: { before: (page) => page.getByLabel("만 14세 이상이에요").check(), after: (page) => page.getByLabel("만 14세 이상이에요").check() },
  },
  "4-joined": { path: "/list?login=new", act: { before: join("가입하고 저장하기"), after: join("시작하기") } },
  "5-share": {
    act: {
      before: (page) => page.getByRole("button", { name: "링크로 공유" }).click(),
      after: (page) => page.getByRole("button", { name: "링크로 공유" }).click(),
    },
  },
  "6-share-ready": { path: "/list?login=ok&then=share", signedIn: true },
  "7-account": { path: "/list?login=ok", signedIn: true, act: { before: toPanel, after: openRow } },
  "8-logout": {
    path: "/list?login=ok",
    signedIn: true,
    act: {
      before: async (page) => {
        await toPanel(page);
        await region(page).getByRole("button", { name: "로그아웃" }).click();
        await page.getByText("로그아웃했어요.").waitFor();
      },
      after: async (page) => {
        await openRow(page);
        await dialog(page).getByRole("button", { name: "로그아웃" }).click();
      },
    },
  },
  "9-expired": { path: "/list?login=expired" },
};

for (const [name, screen] of Object.entries(SCREENS)) {
  for (const version of ["before", "after"]) await shot(version, name, screen);
}
await browser.close();
if (failed.length) {
  console.error(failed.join("\n"));
  process.exit(1);
}
