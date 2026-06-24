import { defineConfig, devices } from "@playwright/test";
import { config as loadEnv } from "dotenv";
import path from "path";

// Playwright 는 Next.js 처럼 자동으로 .env 를 읽지 않는다.
// 매 실행마다 셸에서 환경변수를 주입하기 번거로우므로 직접 로딩.
loadEnv({ path: path.resolve(__dirname, ".env.local"), quiet: true });
loadEnv({ path: path.resolve(__dirname, ".env"), quiet: true });

/**
 * AirDeck E2E 설정 (Playwright).
 *
 * 기본 baseURL 은 https://airdeck.pullsky.com (nginx 진입점). nginx 가 FE(:3000) 로
 * 리버스 프록시하므로 외부에선 3000 포트로 직접 접근하지 않는다. BE 도 같은
 * 호스트라 same-site 컨텍스트라서 인증 쿠키도 정상 동작.
 *
 * 자체서명 인증서를 쓰는 환경이므로 `ignoreHTTPSErrors: true` 가 필요하다.
 *
 * 로컬에서 돌리려면 (BE SameSite 보강 후):
 *   E2E_BASE_URL=http://localhost:3000 npx playwright test
 *
 * 테스트 계정은 환경변수로 주입한다 (.env.local 또는 셸):
 *   E2E_LOGIN_ID, E2E_LOGIN_PASSWORD
 */
// 카테고리별 산출물 분리. npm scripts 가 cross-env 로 E2E_CATEGORY 를 주입한다.
// 미설정 시 "all" (예: 직접 `npx playwright test` 실행한 경우).
const category = process.env.E2E_CATEGORY ?? "all";

export default defineConfig({
  testDir: "./e2e",
  // 실패 산출물(스크린샷·video·trace) 은 카테고리별 폴더에 저장.
  outputDir: `./e2e/results/${category}`,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI
    ? "github"
    : [
        ["list"],
        [
          "html",
          { open: "never", outputFolder: `./e2e/report/${category}` },
        ],
      ],

  use: {
    baseURL: process.env.E2E_BASE_URL ?? "https://airdeck.pullsky.com",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    // 자체서명 HTTPS BE 호출 시 인증서 오류로 fetch 가 막히는 것을 방지
    ignoreHTTPSErrors: true,
  },

  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
