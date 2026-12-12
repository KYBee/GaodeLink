import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:4179";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.e2e.ts",
  use: { baseURL },
  projects: [
    { name: "desktop", use: devices["Desktop Chrome"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: {
    // 묶음 화면을 시험하려고 연습용 묶음(tests/fixtures/bundles.json)을 넣어 빌드한다.
    command: "GAODELINK_BUNDLES_FILE=tests/fixtures/bundles.json npm run build && npm run preview -- -l tcp://127.0.0.1:4179",
    url: baseURL,
    timeout: 120_000,
  },
});
