import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4179";
// 로그인을 끈 빌드. 공개 전의 실제 사이트와 같은 모습이다.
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
      testMatch: ["**/account-off.e2e.ts", "**/mylist.e2e.ts"],
    },
  ],
  webServer: {
    command: [
      "rm -rf out-login-off",
      `NEXT_PUBLIC_ACCOUNT_PROVIDERS= ${operator} ${build}`,
      "mv out out-login-off",
      `NEXT_PUBLIC_ACCOUNT_PROVIDERS=kakao ${operator} NEXT_PUBLIC_PRIVACY_V2_FROM=${PRIVACY_V2_FROM} ${build}`,
      `(OUT_DIR=out-login-off npm run preview -- -l ${loginOffURL.replace("http", "tcp")} & npm run preview -- -l ${baseURL.replace("http", "tcp")})`,
    ].join(" && "),
    url: baseURL,
    timeout: 240_000,
  },
});
