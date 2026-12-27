import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4179";
// 로그인을 끈 빌드. 공개 전의 실제 사이트와 같은 모습이다.
const loginOffURL = "http://127.0.0.1:4180";

// 묶음 화면을 시험하려고 연습용 묶음(tests/fixtures/bundles.json)을 넣어 빌드한다.
const build = "GAODELINK_BUNDLES_FILE=tests/fixtures/bundles.json npm run build";
// 짧은 공유 링크와 구글 애널리틱스를 켠 모습. 자동 시험 브라우저는 세지 않아서, 필요한 시험만 따로 켠다.
const SHARE_AND_GA =
  "NEXT_PUBLIC_SHARE_LINKS_FROM=2026-01-01 NEXT_PUBLIC_GA_ID=G-TEST123 NEXT_PUBLIC_GA_FROM=2026-01-02";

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
      `NEXT_PUBLIC_ACCOUNT_PROVIDERS= ${build}`,
      "mv out out-login-off",
      `NEXT_PUBLIC_ACCOUNT_PROVIDERS=kakao NEXT_PUBLIC_OPERATOR_NAME=시험운영자 NEXT_PUBLIC_PRIVACY_CONTACT=시험연락처 ${SHARE_AND_GA} ${build}`,
      `(OUT_DIR=out-login-off npm run preview -- -l ${loginOffURL.replace("http", "tcp")} & npm run preview -- -l ${baseURL.replace("http", "tcp")})`,
    ].join(" && "),
    url: baseURL,
    timeout: 240_000,
  },
});
