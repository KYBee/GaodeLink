import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4179";
// 로그인을 끈 빌드. 카카오는 꺼 두고 로그인 없는 공유, 숫자 세기, 짧은 링크는 켠다(스위치를 켠 날 뒤의 모습).
// 시험용 서버는 /api 를 돌리지 않아 짧은 링크 요청이 404 로 끝나고, 공유는 긴 링크로 간다(share-link.e2e.ts 는 요청을 흉내 낸다).
// 숫자 세기는 자동 시험 브라우저(navigator.webdriver)를 세지 않아서, 다른 시험은 요청을 보내지 않는다.
// 로그인을 켠 빌드는 켜는 날을 먼 뒤(2099-01-01)로 두어 지금처럼 공유할 때 로그인을 받는다.
// 그날이 지난 모습은 시험 안에서 브라우저 시계를 옮겨 본다(account-share.e2e.ts).
const loginOffURL = "http://127.0.0.1:4180";

// 묶음 화면을 시험하려고 연습용 묶음(tests/fixtures/bundles.json)을 넣어 빌드한다.
const build = "GAODELINK_BUNDLES_FILE=tests/fixtures/bundles.json npm run build";
// 처리방침의 운영자 이름과 연락처. 로그인을 꺼도 처리방침은 있다.
const operator = "NEXT_PUBLIC_OPERATOR_NAME=시험운영자 NEXT_PUBLIC_PRIVACY_CONTACT=시험연락처";
// 로그인을 켠 빌드에만 새 처리방침 시행일을 먼 뒷날로 넣는다. 시험은 브라우저 시계를 옮겨 시행 전후를 본다.
const PRIVACY_V2_FROM = "2099-01-01"; // tests/privacy.e2e.ts 와 같은 날

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  use: { baseURL },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"], testIgnore: "**/account-off.e2e.ts" },
    { name: "mobile", use: devices["Pixel 7"], testIgnore: "**/account-off.e2e.ts" },
    {
      name: "login-off",
      use: { ...devices["Pixel 7"], baseURL: loginOffURL },
      testMatch: ["**/account-off.e2e.ts", "**/mylist.e2e.ts", "**/measurement.e2e.ts", "**/share-link.e2e.ts"],
    },
    // PC의 '폰으로 보내기 (QR)'를 로그인 없이 여는지 본다.
    {
      name: "login-off-desktop",
      use: { ...devices["Desktop Chrome"], baseURL: loginOffURL },
      testMatch: ["**/pc-qr.e2e.ts"],
    },
  ],
  webServer: {
    command: [
      "rm -rf out-login-off",
      `NEXT_PUBLIC_ACCOUNT_PROVIDERS= NEXT_PUBLIC_SHARE_NO_LOGIN_FROM=2000-01-01 NEXT_PUBLIC_COUNT_FROM=2000-01-01 NEXT_PUBLIC_SHORT_LINKS_FROM=2000-01-01 ${operator} ${build}`,
      "mv out out-login-off",
      `NEXT_PUBLIC_ACCOUNT_PROVIDERS=kakao NEXT_PUBLIC_SHARE_NO_LOGIN_FROM=2099-01-01 ${operator} NEXT_PUBLIC_PRIVACY_V2_FROM=${PRIVACY_V2_FROM} NEXT_PUBLIC_GA_ID=G-TEST123 NEXT_PUBLIC_GA_FROM=2000-01-01 ${build}`,
      `(OUT_DIR=out-login-off npm run preview -- -l ${loginOffURL.replace("http", "tcp")} & npm run preview -- -l ${baseURL.replace("http", "tcp")})`,
    ].join(" && "),
    url: baseURL,
    timeout: 240_000,
  },
});
